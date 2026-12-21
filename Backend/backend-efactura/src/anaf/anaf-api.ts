/**
 * API-ul RO e-Factura (api.anaf.ro/{test|prod}/FCTEL/rest), cu token-ul OAuth al firmei.
 *  - listaMesajeFactura?zile=1..60&cif=…  → mesajele din SPV (facturi primite / trimise / erori)
 *  - descarcare?id=…                      → arhiva ZIP cu XML-ul facturii și semnătura MF
 *  - transformare/{FACT1|FCN}/DA          → PDF generat de ANAF din XML (serviciu public)
 * Limită: 1000 de cereri pe minut (HTTP 429 peste limită).
 */
import type { AnafEnvironment } from "../connection/connection.entity";
import { AnafError } from "./anaf-oauth";

const API_BASE: Record<AnafEnvironment, string> = {
  test: "https://api.anaf.ro/test/FCTEL/rest",
  prod: "https://api.anaf.ro/prod/FCTEL/rest",
};
const PDF_URL = "https://webservicesp.anaf.ro/prod/FCTEL/rest/transformare";

export type AnafMessage = {
  id: string;
  uploadId: string | null;
  type: string;
  details: string;
  cif: string;
  createdAt: Date | null;
};

const apiBase = (environment: AnafEnvironment) => API_BASE[environment];

async function apiGet(environment: AnafEnvironment, token: string, path: string, body?: string) {
  let response: Response;
  try {
    response = await fetch(apiBase(environment) + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "content-type": "text/plain" }),
      },
      body,
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new AnafError("API-ul ANAF e-Factura nu răspunde. Încearcă din nou.");
  }
  if (response.status === 401 || response.status === 403)
    throw new AnafError(
      "ANAF a refuzat accesul. Verifică dacă certificatul folosit la conectare are drepturi SPV pentru acest CIF.",
      response.status,
    );
  if (response.status === 429)
    throw new AnafError("Limita de cereri ANAF a fost depășită. Încearcă din nou peste un minut.", 429);
  if (!response.ok) throw new AnafError(`API-ul ANAF a răspuns cu HTTP ${response.status}.`, response.status);
  return response;
}

/** `data_creare` vine ca "YYYYMMDDHHmm", ora României. */
function parseAnafDate(value: unknown): Date | null {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(value ?? ""));
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Mesajele din SPV din ultimele `days` zile (1–60) pentru CIF-ul dat. */
export async function listMessages(
  environment: AnafEnvironment,
  token: string,
  cif: string,
  days: number,
): Promise<AnafMessage[]> {
  const params = new URLSearchParams({ zile: String(days), cif });
  const response = await apiGet(environment, token, `/listaMesajeFactura?${params}`);
  const data = (await response.json().catch(() => null)) as {
    mesaje?: Record<string, unknown>[];
    eroare?: string;
  } | null;
  if (!data) throw new AnafError("Răspuns invalid de la ANAF la lista de mesaje.");
  if (data.eroare) {
    // ANAF întoarce „eroare" și când pur și simplu nu există mesaje în interval.
    if (/nu exista mesaje/i.test(data.eroare)) return [];
    throw new AnafError(`ANAF: ${data.eroare}`);
  }
  return (data.mesaje ?? []).map((m) => ({
    id: String(m.id ?? ""),
    uploadId: m.id_solicitare != null ? String(m.id_solicitare) : null,
    type: String(m.tip ?? ""),
    details: String(m.detalii ?? ""),
    cif: String(m.cif ?? ""),
    createdAt: parseAnafDate(m.data_creare),
  }));
}

/** Descarcă arhiva ZIP a unui mesaj (XML-ul facturii + semnătura MF). */
export async function downloadMessage(
  environment: AnafEnvironment,
  token: string,
  messageId: string,
): Promise<Buffer> {
  const response = await apiGet(
    environment,
    token,
    `/descarcare?${new URLSearchParams({ id: messageId })}`,
  );
  const body = Buffer.from(await response.arrayBuffer());
  // La eroare (ex. limita de descărcări depășită) ANAF răspunde cu JSON în loc de ZIP.
  if (body.subarray(0, 2).toString("latin1") !== "PK") {
    let reason = "răspuns neașteptat";
    try {
      const data = JSON.parse(body.toString("utf8"));
      reason = data.eroare || data.message || reason;
    } catch {}
    throw new AnafError(`Mesajul ${messageId} nu a putut fi descărcat: ${reason}`);
  }
  return body;
}

/** Generează PDF-ul unei facturi prin serviciul public ANAF de transformare (fără validare). */
export async function xmlToPdf(xml: string, documentType: "invoice" | "credit_note") {
  const standard = documentType === "credit_note" ? "FCN" : "FACT1";
  let response: Response;
  try {
    response = await fetch(`${PDF_URL}/${standard}/DA`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: xml,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AnafError("Serviciul ANAF de generare PDF nu răspunde. Încearcă din nou.");
  }
  const body = Buffer.from(await response.arrayBuffer());
  if (!response.ok || body.subarray(0, 4).toString("latin1") !== "%PDF")
    throw new AnafError("ANAF nu a putut genera PDF-ul pentru această factură.");
  return body;
}

const VALIDATE_URL = "https://webservicesp.anaf.ro/prod/FCTEL/rest/validare/FACT1";

/** Validarea publică ANAF (schemă + reguli CIUS-RO), fără autentificare și fără efect fiscal. */
export async function validateInvoiceXml(xml: string): Promise<{ ok: boolean; messages: string[] }> {
  let response: Response;
  try {
    response = await fetch(VALIDATE_URL, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: xml,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AnafError("Serviciul ANAF de validare nu răspunde. Încearcă din nou.");
  }
  const data = (await response.json().catch(() => null)) as {
    stare?: string;
    Messages?: Array<{ message?: string }>;
  } | null;
  if (!data?.stare) throw new AnafError(`Serviciul ANAF de validare a răspuns cu HTTP ${response.status}.`);
  return {
    ok: data.stare === "ok",
    messages: (data.Messages ?? []).map((m) => String(m.message ?? "")).filter(Boolean),
  };
}

const attr = (xml: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(xml)?.[1] ?? null;
const errorMessages = (xml: string) =>
  [...xml.matchAll(/errorMessage="([^"]*)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));

/** Încarcă o factură UBL în SPV pentru `cif`; întoarce indexul de încărcare. */
export async function uploadInvoice(environment: AnafEnvironment, token: string, cif: string, xml: string) {
  const response = await apiGet(environment, token, `/upload?${new URLSearchParams({ standard: "UBL", cif })}`, xml);
  const body = await response.text();
  const index = attr(body, "index_incarcare");
  if (attr(body, "ExecutionStatus") !== "0" || !index)
    throw new AnafError(`ANAF a respins încărcarea: ${errorMessages(body).join(" ") || "răspuns neașteptat"}`);
  return index;
}

/** Starea unei încărcări: „ok”, „nok”, „in prelucrare” sau „XML cu erori nepreluat de sistem”. */
export async function uploadStatus(environment: AnafEnvironment, token: string, index: string) {
  const response = await apiGet(environment, token, `/stareMesaj?${new URLSearchParams({ id_incarcare: index })}`);
  const body = await response.text();
  const errors = errorMessages(body);
  return { state: attr(body, "stare") ?? (errors.length ? "eroare" : "necunoscut"), downloadId: attr(body, "id_descarcare"), errors };
}
