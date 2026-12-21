"use client";
import { useEffect, useState, type FormEvent } from "react";
import { err } from "@/shared/lib/errors";
import {
  anafCallbackUrl,
  checkAnafConfig,
  disconnectAnaf,
  getEfacturaSettings,
  importAnafRefreshToken,
  saveEfacturaSettings,
  startAnafConnect,
  testAnafConnection,
} from "../api";
import {
  environmentLabels,
  type AnafEnvironment,
  type EfacturaSettings,
} from "../types";
import "./efactura.css";

/** Parametrii cu care backend-ul trimite browserul înapoi după callback-ul ANAF. */
const ANAF_RETURN_PARAMS = ["anaf", "anaf_error", "anaf_message"];
const ANAF_ERRORS: Record<string, string> = {
  access_denied:
    "ANAF a refuzat autorizarea (access_denied) după verificarea certificatului. Certificatul trebuie să fie " +
    "înregistrat în SPV cu drept de persoană juridică (reprezentant legal, desemnat sau împuternicit) pentru firmă. " +
    "Verifică și că ai ales certificatul corect în fereastra browserului și că ai finalizat autentificarea în mai " +
    "puțin de un minut.",
  no_pending_request: "Conectarea a expirat sau nu a fost pornită din aplicație. Apasă din nou „Conectează la ANAF”.",
  invalid_grant:
    "ANAF nu a acceptat codul de autorizare (expirat sau deja folosit). Codul e valabil doar 60 de secunde; încearcă din nou.",
  invalid_client: "ANAF nu a acceptat Client ID / Client Secret. Verifică valorile din Profil Oauth.",
};

/** Citește rezultatul conectării din URL și îl șterge, ca să nu reapară la reîncărcare. */
function takeAnafReturn() {
  const url = new URL(window.location.href);
  const status = url.searchParams.get("anaf");
  if (!status) return null;
  const result = {
    ok: status === "connected",
    error: url.searchParams.get("anaf_error") || "",
    message: url.searchParams.get("anaf_message") || "",
  };
  ANAF_RETURN_PARAMS.forEach((p) => url.searchParams.delete(p));
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  return result;
}

const dateTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ro-RO", {
        timeZone: "Europe/Bucharest",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

/** Conexiunea cu ANAF (mediu, Client ID/Secret, OAuth). Se afișează în pagina Companie. */
export function EfacturaConnection({ canWrite }: { canWrite: boolean }) {
  const [settings, setSettings] = useState<EfacturaSettings | null>(null);
  const [form, setForm] = useState({ clientId: "", clientSecret: "", redirectUri: "", cif: "" });
  const [busy, setBusy] = useState<"" | "save" | "env" | "connect" | "check" | "import" | "test" | "disconnect">("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState("");

  function apply(data: EfacturaSettings) {
    setSettings(data);
    setForm({
      clientId: data.clientId || "",
      clientSecret: "",
      redirectUri: data.redirectUri || "",
      cif: data.cif || "",
    });
  }

  // Setările + rezultatul conectării, când backend-ul ne trimite înapoi din ANAF (?anaf=connected|error).
  useEffect(() => {
    let live = true;
    const anafReturn = takeAnafReturn();
    if (anafReturn?.ok) setNotice("Conectarea la ANAF a reușit.");
    else if (anafReturn)
      setError(
        ANAF_ERRORS[anafReturn.error] ??
          `Conectarea la ANAF a eșuat: ${anafReturn.message || anafReturn.error || "eroare necunoscută"}.`,
      );
    getEfacturaSettings()
      .then((data) => live && apply(data))
      .catch((e) => live && setError(err(e)));
    return () => {
      live = false;
    };
  }, []);

  async function run<T>(kind: typeof busy, action: () => Promise<T>, done?: (result: T) => void) {
    if (busy) return;
    setBusy(kind);
    setNotice("");
    setError("");
    try {
      done?.(await action());
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy("");
    }
  }

  function changeEnvironment(environment: AnafEnvironment) {
    if (!settings || environment === settings.environment) return;
    if (
      environment === "prod" &&
      !window.confirm("Treci pe mediul de producție? Facturile se vor citi din SPV-ul real al firmei.")
    )
      return;
    void run("env", () => saveEfacturaSettings({ environment }), (data) => {
      apply(data);
      setNotice(`Mediul ANAF a fost schimbat pe ${environmentLabels[environment]}.`);
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (settings?.clientId && form.clientId.trim() !== settings.clientId && settings.connected) {
      if (!window.confirm("Schimbarea Client ID-ului deconectează aplicația de la ANAF. Continui?")) return;
    }
    void run(
      "save",
      () =>
        saveEfacturaSettings({
          clientId: form.clientId,
          redirectUri: form.redirectUri,
          cif: form.cif,
          ...(form.clientSecret.trim() ? { clientSecret: form.clientSecret } : {}),
        }),
      (data) => {
        apply(data);
        setNotice("Setările eFactura au fost salvate.");
      },
    );
  }

  function connect() {
    // ANAF trimite browserul la backend (Redirect URI), care schimbă codul pe token și ne aduce înapoi aici.
    void run("connect", () => startAnafConnect(window.location.origin), ({ url }) => {
      window.location.assign(url);
    });
  }

  function importToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("import", () => importAnafRefreshToken(refreshToken), (data) => {
      apply(data);
      setRefreshToken("");
      setNotice("Refresh token-ul a fost acceptat de ANAF. Aplicația este conectată.");
    });
  }

  function check() {
    void run("check", checkAnafConfig, (result) => {
      if (result.ok) setNotice(result.message);
      else setError(result.message);
    });
  }

  function test() {
    void run("test", testAnafConnection, (result) => {
      if (result.ok) setNotice(result.message);
      else setError(result.message);
    });
  }

  function disconnect() {
    if (!window.confirm("Deconectezi aplicația de la ANAF? Token-urile salvate vor fi șterse.")) return;
    void run("disconnect", disconnectAnaf, (data) => {
      apply(data);
      setNotice("Aplicația a fost deconectată de la ANAF.");
    });
  }

  if (!settings)
    return (
      <section className="panel">
        {error ? <p role="alert">{error}</p> : <p>Se încarcă conexiunea ANAF…</p>}
      </section>
    );

  const env = settings.environment;
  const saved = !!settings.clientId && settings.hasClientSecret && !!settings.redirectUri;
  const dirty =
    form.clientId !== (settings.clientId || "") ||
    form.redirectUri !== (settings.redirectUri || "") ||
    form.cif !== (settings.cif || "") ||
    !!form.clientSecret.trim();
  const callbackUrl = typeof window !== "undefined" ? anafCallbackUrl() : "";
  // ANAF acceptă doar Callback URL https; local gateway-ul e pe http, deci trebuie un tunel.
  const callbackIsHttps = callbackUrl.startsWith("https://");
  const gatewayOrigin = callbackUrl ? new URL(callbackUrl).origin : "";

  return (
    <>
      <section className="panel efactura-panel">
        <div className="panel-title">
          <div>
            <h2>Conexiune ANAF</h2>
            <p className="muted-note">
              Facturile primite și trimise prin SPV, preluate automat prin API-ul RO e-Factura.
            </p>
          </div>
          <span className={`status ${settings.connected ? "status-active" : "status-cancelled"}`}>
            {settings.connected ? "Conectat" : "Neconectat"}
          </span>
        </div>

        <div className="efactura-env" role="radiogroup" aria-label="Mediul ANAF">
          {(["test", "prod"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={env === value}
              className={`efactura-env-option${env === value ? " selected" : ""} env-${value}`}
              disabled={!canWrite || busy !== ""}
              onClick={() => changeEnvironment(value)}
            >
              <strong>{environmentLabels[value]}</strong>
              <small>
                {value === "test"
                  ? "api.anaf.ro/test — pentru încercări, fără efect fiscal"
                  : "api.anaf.ro/prod — SPV-ul real al firmei"}
              </small>
            </button>
          ))}
        </div>
        <p className="muted-note">
          Același token ANAF funcționează pe ambele medii. Facturile din test și din producție se păstrează separat.
        </p>

        {settings.connected && (
          <dl className="efactura-facts">
            <div>
              <dt>Conectat de</dt>
              <dd>{settings.connectedBy || "—"} · {dateTime(settings.connectedAt)}</dd>
            </div>
            <div>
              <dt>Token valabil până la</dt>
              <dd>{dateTime(settings.tokenExpiresAt)} (se reînnoiește automat)</dd>
            </div>
            <div>
              <dt>Reconectare necesară până la</dt>
              <dd>{dateTime(settings.refreshExpiresAt)}</dd>
            </div>
          </dl>
        )}

        <form onSubmit={save}>
          <div className="grid">
            <label>
              Client ID
              <input
                value={form.clientId}
                maxLength={128}
                readOnly={!canWrite}
                autoComplete="off"
                onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
              />
            </label>
            <label>
              Client Secret
              <input
                type="password"
                value={form.clientSecret}
                maxLength={256}
                readOnly={!canWrite}
                autoComplete="new-password"
                placeholder={settings.hasClientSecret ? "Salvat — completează doar pentru a-l schimba" : ""}
                onChange={(e) => setForm((f) => ({ ...f, clientSecret: e.target.value }))}
              />
            </label>
            <label>
              Redirect URI (Callback URL)
              <input
                value={form.redirectUri}
                maxLength={500}
                readOnly={!canWrite}
                placeholder={callbackIsHttps ? callbackUrl : "https://adresa-tunelului/api/efactura/oauth/callback"}
                onChange={(e) => setForm((f) => ({ ...f, redirectUri: e.target.value }))}
              />
              {canWrite && callbackIsHttps && form.redirectUri !== callbackUrl && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setForm((f) => ({ ...f, redirectUri: callbackUrl }))}
                >
                  Folosește adresa serverului ({callbackUrl})
                </button>
              )}
              {callbackUrl && !callbackIsHttps && (
                <small className="muted-note">
                  ANAF acceptă doar adrese https. Local, pornește un tunel spre API Gateway (de ex.{" "}
                  <code>cloudflared tunnel --url {gatewayOrigin}</code>) și pune aici{" "}
                  <code>https://…/api/efactura/oauth/callback</code>. Aplicația o folosești în continuare de pe
                  adresa obișnuită.
                </small>
              )}
            </label>
            <label>
              CIF interogat
              <input
                value={form.cif}
                maxLength={12}
                readOnly={!canWrite}
                placeholder={settings.companyCui ? `${settings.companyCui} (din Date firmă)` : "ex. 12345678"}
                onChange={(e) => setForm((f) => ({ ...f, cif: e.target.value }))}
              />
            </label>
          </div>
          {notice && <small className="company-lookup-status" role="status">{notice}</small>}
          {error && <p role="alert">{error}</p>}
          {canWrite && (
            <div className="actions">
              <button disabled={busy !== "" || !dirty}>{busy === "save" ? "Se salvează…" : "Salvează"}</button>
              <button
                type="button"
                className="secondary"
                disabled={busy !== "" || !saved || dirty}
                title={dirty ? "Salvează mai întâi modificările." : undefined}
                onClick={connect}
              >
                {busy === "connect" ? "Se deschide ANAF…" : settings.connected ? "Reconectează la ANAF" : "Conectează la ANAF"}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy !== "" || !saved || dirty}
                title="Verifică la ANAF Client ID-ul și Redirect URI-ul, fără certificat."
                onClick={check}
              >
                {busy === "check" ? "Se verifică…" : "Verifică la ANAF"}
              </button>
              {settings.connected && (
                <button type="button" className="secondary" disabled={busy !== ""} onClick={test}>
                  {busy === "test" ? "Se testează…" : "Testează conexiunea"}
                </button>
              )}
              {settings.connected && (
                <button type="button" className="danger-button" disabled={busy !== ""} onClick={disconnect}>
                  Deconectează
                </button>
              )}
            </div>
          )}
        </form>

        <details className="efactura-help">
          <summary>Cum obții Client ID și Client Secret de la ANAF</summary>
          <ol>
            <li>
              Pe <a href="https://www.anaf.ro" target="_blank" rel="noreferrer">anaf.ro</a> intră la Servicii
              Online → Înregistrare utilizatori → <strong>Dezvoltatori aplicații</strong> → Înregistrare pentru
              API-uri și creează un cont de dezvoltator (sau folosește contul existent de SPV).
            </li>
            <li>
              În <strong>Profil Oauth</strong> → Gestionare aplicații: completează o denumire, la{" "}
              <strong>Callback URL</strong> pune exact valoarea din „Redirect URI” de mai sus, la Serviciu alege{" "}
              <strong>E-Factura</strong> și apasă „Generare Client ID”.
            </li>
            <li>Copiază Client ID și Client Secret aici și salvează.</li>
            <li>
              Apasă „Conectează la ANAF”. Autentificarea se face cu certificatul digital calificat al unei persoane
              cu drept de SPV pentru firmă (reprezentant legal, desemnat sau împuternicit).
            </li>
          </ol>
          <p className="muted-note">
            Token-ul de acces e valabil 90 de zile și se reînnoiește automat; reconectarea cu certificatul e
            necesară o dată la 365 de zile. Callback URL-ul trebuie să fie https și să se termine în{" "}
            <code>/api/efactura/oauth/callback</code>; la ANAF poți adăuga mai multe (butonul „+”), de ex. unul
            pentru producție și unul pentru tunelul de dezvoltare.
          </p>
        </details>

        {canWrite && saved && (
          <details className="efactura-help">
            <summary>Conectare cu un refresh token existent</summary>
            <p className="muted-note">
              Dacă ai deja un refresh token emis de ANAF pentru <strong>aceeași aplicație</strong> (același Client
              ID), de exemplu obținut din Postman conform ghidului ANAF, îl poți folosi în locul conectării din
              browser. Aplicația cere imediat la ANAF token-uri noi cu el.
            </p>
            <form onSubmit={importToken}>
              <label>
                Refresh token
                <textarea
                  value={refreshToken}
                  rows={3}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setRefreshToken(e.target.value)}
                />
              </label>
              <div className="actions">
                <button disabled={busy !== "" || refreshToken.trim().length < 20}>
                  {busy === "import" ? "Se verifică la ANAF…" : "Conectează cu refresh token"}
                </button>
              </div>
            </form>
          </details>
        )}
      </section>
    </>
  );
}
