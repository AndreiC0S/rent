import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * Criptare AES-256-GCM pentru Client Secret și token-urile ANAF, cu cheia din EFACTURA_SECRET_KEY.
 * Token-urile dau acces la toate facturile firmei din SPV, așa că nu stau în clar în baza de date.
 * Format: "v1:<iv>:<tag>:<date>" (base64) — același ca în versiunea anterioară a serviciului.
 */
function key() {
  const raw = process.env.EFACTURA_SECRET_KEY?.trim();
  if (!raw || raw.length < 32)
    throw new Error("Setează EFACTURA_SECRET_KEY (minim 32 de caractere) în Backend/backend-efactura/.env.");
  return createHash("sha256").update(raw).digest();
}

export function assertSecretKey() {
  key();
}

export function encrypt(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

/** null dacă valoarea lipsește sau nu mai poate fi decriptată (de ex. cheia s-a schimbat). */
export function decrypt(value: string | null | undefined): string | null {
  if (!value) return null;
  const [version, iv, tag, data] = value.split(":");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
