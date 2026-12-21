import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

export type VariableMeta = {
  key: string;
  label: string;
  group: string;
};

/** Known placeholders the platform can fill from DB or manual extras. */
export const VARIABLE_CATALOG: VariableMeta[] = [
  { key: "client.name", label: "Nume client", group: "Client" },
  { key: "client.address", label: "Adresă client", group: "Client" },
  { key: "client.phone", label: "Telefon client", group: "Client" },
  { key: "client.email", label: "E-mail client", group: "Client" },
  { key: "client.identifier", label: "CNP / CUI", group: "Client" },
  { key: "client.cnp", label: "CNP", group: "Client" },
  { key: "client.idSeries", label: "Serie CI", group: "Client" },
  { key: "client.idNumber", label: "Număr CI", group: "Client" },
  { key: "client.city", label: "Oraș client", group: "Client" },
  { key: "client.county", label: "Județ client", group: "Client" },
  { key: "resource.name", label: "Denumire resursă", group: "Resursă" },
  { key: "resource.type", label: "Tip resursă", group: "Resursă" },
  { key: "resource.address", label: "Adresă (apartament)", group: "Resursă" },
  { key: "resource.serialNumber", label: "Serie (utilaj)", group: "Resursă" },
  { key: "vehicle.brand", label: "Marcă", group: "Vehicul" },
  { key: "vehicle.model", label: "Model", group: "Vehicul" },
  { key: "vehicle.plate", label: "Număr înmatriculare", group: "Vehicul" },
  { key: "vehicle.vin", label: "VIN", group: "Vehicul" },
  { key: "vehicle.year", label: "An fabricație", group: "Vehicul" },
  { key: "vehicle.fuelType", label: "Combustibil", group: "Vehicul" },
  { key: "vehicle.color", label: "Culoare", group: "Vehicul" },
  { key: "vehicle.transmission", label: "Cutie de viteze", group: "Vehicul" },
  { key: "vehicle.seats", label: "Număr locuri", group: "Vehicul" },
  { key: "vehicle.startMileage", label: "Kilometraj inițial", group: "Vehicul" },
  { key: "reservation.startDate", label: "Data preluării", group: "Rezervare" },
  { key: "reservation.startTime", label: "Ora preluării", group: "Rezervare" },
  { key: "reservation.endDate", label: "Data returnării", group: "Rezervare" },
  { key: "reservation.endTime", label: "Ora returnării", group: "Rezervare" },
  { key: "reservation.days", label: "Număr zile", group: "Rezervare" },
  { key: "reservation.price", label: "Preț rezervare", group: "Rezervare" },
  { key: "reservation.units", label: "Număr unități facturate", group: "Rezervare" },
  { key: "reservation.unit", label: "Unitate (oră/zi/noapte…)", group: "Rezervare" },
  { key: "reservation.currency", label: "Valută", group: "Rezervare" },
  { key: "reservation.rentPrice", label: "Chirie (fără extra-uri)", group: "Rezervare" },
  { key: "reservation.extras", label: "Servicii suplimentare (listă)", group: "Rezervare" },
  { key: "reservation.extrasPrice", label: "Total servicii suplimentare", group: "Rezervare" },
  { key: "reservation.discount", label: "Reducere", group: "Rezervare" },
  { key: "reservation.vat", label: "TVA", group: "Rezervare" },
  { key: "reservation.pickupLocation", label: "Loc preluare", group: "Rezervare" },
  { key: "reservation.returnLocation", label: "Loc returnare", group: "Rezervare" },
  { key: "contract.number", label: "Număr contract", group: "Contract" },
  { key: "contract.date", label: "Data contract", group: "Contract" },
  { key: "contract.dailyRate", label: "Tarif zilnic", group: "Contract" },
  { key: "contract.totalPrice", label: "Preț total", group: "Contract" },
  { key: "contract.price", label: "Preț contract", group: "Contract" },
  { key: "contract.deposit", label: "Garanție", group: "Contract" },
  { key: "company.name", label: "Denumire firmă", group: "Companie" },
  { key: "company.cui", label: "CUI firmă", group: "Companie" },
  { key: "company.registrationNumber", label: "Nr. Registrul Comerțului", group: "Companie" },
  { key: "company.address", label: "Adresă firmă", group: "Companie" },
  { key: "company.representative", label: "Reprezentant legal", group: "Companie" },
  { key: "handover.mileage", label: "Kilometraj predare", group: "Predare" },
  { key: "handover.fuelLevel", label: "Combustibil predare", group: "Predare" },
  { key: "handover.notes", label: "Observații predare", group: "Predare" },
  { key: "handover.returnMileage", label: "Kilometraj returnare", group: "Predare" },
  { key: "handover.returnFuelLevel", label: "Combustibil returnare", group: "Predare" },
  { key: "handover.condition", label: "Stare / daune", group: "Predare" },
];

export const KNOWN_VARIABLES = VARIABLE_CATALOG.map((v) => v.key);

export type KnownVariable = (typeof KNOWN_VARIABLES)[number];

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

export const DEFAULT_TEMPLATE_HTML = `<h1>Contract de închiriere</h1>
<p>Încheiat între <strong>{{company.name}}</strong> și <strong>{{client.name}}</strong>.</p>
<p>Client: {{client.name}}, CNP/CUI {{client.identifier}}, tel. {{client.phone}}, {{client.address}}.</p>
<p>Vehicul: {{vehicle.brand}} {{vehicle.model}}, nr. {{vehicle.plate}}, VIN {{vehicle.vin}}.</p>
<p>Perioadă: {{reservation.startDate}} – {{reservation.endDate}}.</p>
<p>Tarif: {{contract.dailyRate}} / zi · Total: {{contract.price}} · Garanție: {{contract.deposit}}.</p>
<p>Data: {{contract.date}}</p>`;

export function extractVariablesFromText(source: string): string[] {
  const found = new Set<string>();
  PLACEHOLDER.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PLACEHOLDER.exec(source))) found.add(match[1]);
  return [...found].sort();
}

export function fillPlaceholders(
  source: string,
  flatValues: Record<string, string>,
) {
  return source.replace(PLACEHOLDER, (_, key: string) => flatValues[key] ?? "");
}

export function assertDocx(buffer: Buffer) {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b)
    throw new Error("Fișierul nu este un document Word (.docx) valid.");
}

export function extractVariables(buffer: Buffer): string[] {
  assertDocx(buffer);
  const zip = new PizZip(buffer);
  const texts: string[] = [];
  for (const name of Object.keys(zip.files)) {
    if (!name.endsWith(".xml")) continue;
    const file = zip.file(name);
    if (!file || file.dir) continue;
    texts.push(file.asText());
  }
  return extractVariablesFromText(texts.join("\n"));
}

function nest(flat: Record<string, string>) {
  const root: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split(".");
    let cursor: Record<string, unknown> = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (typeof cursor[part] !== "object" || cursor[part] === null)
        cursor[part] = {};
      cursor = cursor[part] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]] = value;
  }
  return root;
}

export function fillDocx(
  templateBuffer: Buffer,
  flatValues: Record<string, string>,
) {
  assertDocx(templateBuffer);
  const zip = new PizZip(templateBuffer);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: "{{", end: "}}" },
  });
  doc.render(nest(flatValues));
  return doc.getZip().generate({ type: "nodebuffer" }) as Buffer;
}

export async function htmlToDocxBuffer(html: string, title: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const HTMLtoDOCX = require("html-to-docx") as (
    html: string,
    header?: string | null,
    options?: Record<string, unknown>,
  ) => Promise<Buffer | ArrayBuffer>;
  const wrapped = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${html}</body></html>`;
  const result = await HTMLtoDOCX(wrapped, null, {
    title,
    font: "Times New Roman",
    fontSize: 28,
  });
  return Buffer.isBuffer(result) ? result : Buffer.from(result);
}
