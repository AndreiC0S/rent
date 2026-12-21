/**
 * Clientul OAuth 2.0 ANAF, scris după ghidul „Înregistrare dezvoltatori de aplicații — profil OAuth”
 * (ANAF, noiembrie 2026) și „Procedura de înregistrare a aplicațiilor în portalul ANAF”.
 *
 * Setările din ghid (exemplul POSTMAN), traduse în cereri HTTP:
 *  - Grant Type: Authorization Code. Scope și State se lasă necompletate, deci nu se trimit.
 *  - Autorizare: GET https://logincert.anaf.ro/anaf-oauth2/v1/authorize
 *      ?response_type=code&client_id=…&redirect_uri=…&token_content_type=jwt
 *    Browserul utilizatorului prezintă aici certificatul digital calificat cu rol SPV PJ.
 *  - Token: POST https://logincert.anaf.ro/anaf-oauth2/v1/token
 *      Client Authentication „Send as Basic Auth header”: Authorization: Basic base64(client_id:client_secret)
 *      corp x-www-form-urlencoded: grant_type=authorization_code, code, redirect_uri, token_content_type=jwt
 *  - Refresh: POST la același URL, Basic Auth, corp x-www-form-urlencoded cu doar doi parametri:
 *      grant_type=refresh_token, refresh_token. Răspunsul conține un access_token și un refresh_token noi.
 *  - „TOKEN: 60 de secunde — intervalul de obținere a unui token valid”: codul se schimbă imediat.
 *  - Access token JWT: 90 de zile. Refresh token: 365 de zile.
 *  - Test: GET https://api.anaf.ro/TestOauth/jaxrs/hello?name=… cu Authorization: Bearer <access token>.
 */

export const ANAF_AUTHORIZE_URL = "https://logincert.anaf.ro/anaf-oauth2/v1/authorize";
export const ANAF_TOKEN_URL = "https://logincert.anaf.ro/anaf-oauth2/v1/token";
export const ANAF_TEST_OAUTH_URL = "https://api.anaf.ro/TestOauth/jaxrs/hello";

export const ACCESS_TOKEN_DAYS = 90;
export const REFRESH_TOKEN_DAYS = 365;
const DAY_MS = 86_400_000;

export class AnafError extends Error {
  constructor(
    message: string,
    /** Statusul HTTP al răspunsului ANAF, dacă a existat unul. */
    readonly status?: number,
    /** Codul de eroare OAuth întors de ANAF (de ex. invalid_grant), dacă există. */
    readonly code?: string,
  ) {
    super(message);
  }
}

export type AnafClient = { clientId: string; clientSecret: string };

export type AnafTokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  /** null când ANAF nu a emis un refresh token nou și nu i se poate citi expirarea; se păstrează cea veche. */
  refreshExpiresAt: Date | null;
};

/** Pasul 1: adresa la care e trimis browserul pentru autentificarea cu certificatul. */
export function authorizeUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    token_content_type: "jwt",
  });
  return `${ANAF_AUTHORIZE_URL}?${params}`;
}

/**
 * Verificare fără certificat: ANAF răspunde cu redirect spre pagina de certificat (/my.policy) când
 * Client ID-ul și Redirect URI-ul sunt acceptate, și cu 400 + error_description când nu sunt.
 */
export async function probeAuthorize(clientId: string, redirectUri: string) {
  let response: Response;
  try {
    response = await fetch(authorizeUrl(clientId, redirectUri), {
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new AnafError("Serverul de autentificare ANAF nu răspunde. Încearcă din nou.");
  }
  const location = response.headers.get("location") || "";
  if (response.status >= 300 && response.status < 400 && location.includes("my.policy"))
    return { ok: true as const };
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  return {
    ok: false as const,
    error: String(data?.error || `HTTP ${response.status}`),
    description: String(data?.error_description || "Răspuns neașteptat de la ANAF."),
  };
}

/** Data de expirare din câmpul `exp` al unui JWT, dacă se poate citi. */
function jwtExpiry(token: string): Date | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? new Date(payload.exp * 1000) : null;
  } catch {
    return null;
  }
}

async function tokenRequest(client: AnafClient, form: Record<string, string>): Promise<AnafTokens> {
  let response: Response;
  try {
    response = await fetch(ANAF_TOKEN_URL, {
      method: "POST",
      headers: {
        authorization: "Basic " + Buffer.from(`${client.clientId}:${client.clientSecret}`).toString("base64"),
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AnafError("Serverul de autentificare ANAF nu răspunde. Încearcă din nou.");
  }
  const text = await response.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* răspuns care nu e JSON: îl raportăm mai jos */
  }
  const accessToken = typeof data?.access_token === "string" ? data.access_token : "";
  if (!response.ok || !accessToken) {
    const code = typeof data?.error === "string" ? data.error : undefined;
    const reason = data?.error_description || data?.error || text.slice(0, 200) || `HTTP ${response.status}`;
    throw new AnafError(`ANAF a refuzat emiterea token-ului: ${String(reason)}`, response.status, code);
  }
  const issuedRefresh = typeof data?.refresh_token === "string" && data.refresh_token ? data.refresh_token : null;
  const refreshToken = issuedRefresh ?? form.refresh_token;
  if (!refreshToken) throw new AnafError("ANAF nu a întors un refresh token.", response.status);
  const now = Date.now();
  const expiresIn = Number(data?.expires_in);
  return {
    accessToken,
    refreshToken,
    accessExpiresAt:
      jwtExpiry(accessToken) ?? new Date(now + (expiresIn > 0 ? expiresIn * 1000 : ACCESS_TOKEN_DAYS * DAY_MS)),
    refreshExpiresAt:
      jwtExpiry(refreshToken) ?? (issuedRefresh ? new Date(now + REFRESH_TOKEN_DAYS * DAY_MS) : null),
  };
}

/** Pasul 2: schimbă codul de autorizare pe access + refresh token. */
export function exchangeCode(client: AnafClient, code: string, redirectUri: string) {
  return tokenRequest(client, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    token_content_type: "jwt",
  });
}

/** Access token nou (și refresh token nou) pe baza refresh token-ului. */
export function refreshTokens(client: AnafClient, refreshToken: string) {
  return tokenRequest(client, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

/**
 * Apelează serviciul de test ANAF „TestOauth”, accesibil cu orice token emis de IdP.
 * Răspunsul ecoază antetele cererii, inclusiv `serial_certificate`: seria certificatului
 * pentru care a fost emis token-ul.
 */
export async function testOauth(accessToken: string) {
  let response: Response;
  try {
    response = await fetch(`${ANAF_TEST_OAUTH_URL}?${new URLSearchParams({ name: "Rent Desk" })}`, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new AnafError("Serviciul ANAF TestOauth nu răspunde. Încearcă din nou.");
  }
  const body = await response.text();
  const serial = /key=serial_certificate\s*val=\[([^\]]*)\]/i.exec(body)?.[1]?.trim() || null;
  return {
    ok: response.ok,
    status: response.status,
    greeting: response.ok ? body.split("\n")[0].trim().slice(0, 200) : null,
    serialCertificate: serial,
  };
}
