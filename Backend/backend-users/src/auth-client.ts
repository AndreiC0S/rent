import { ServiceUnavailableException } from "@nestjs/common";
import { internalKey } from "./server";

/**
 * Apeluri interne către backend-auth, pentru ce ține de sesiuni și linkuri de resetare.
 * Rutele `/internal/*` nu sunt expuse de API Gateway.
 */
const identity = () =>
  "http://127.0.0.1:" + (process.env.IDENTITY_PORT || 4311);

async function call<T>(path: string, method: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(identity() + path, {
      method,
      headers: { "x-internal-key": internalKey() },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new ServiceUnavailableException(
      "Serviciul de autentificare nu răspunde.",
    );
  }
  if (!response.ok)
    throw new ServiceUnavailableException(
      "Serviciul de autentificare a refuzat operațiunea.",
    );
  return (await response.json()) as T;
}

/** Închide toate sesiunile unui utilizator (dezactivare, ștergere, parolă nouă). */
export const revokeAllSessions = (userId: number) =>
  call<{ ok: true }>(`/internal/sessions/${userId}`, "DELETE");

/** Generează un token de resetare a parolei, valabil o oră. */
export const createResetToken = (userId: number) =>
  call<{ token: string; expiresAt: string }>(
    `/internal/reset-links/${userId}`,
    "POST",
  );
