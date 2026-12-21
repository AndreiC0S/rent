import { XMLParser } from "fast-xml-parser";
import { readZip } from "./zip";

/** Datele de sinteză citite din XML-ul UBL (RO_CIUS) al unei facturi. */
export type InvoiceSummary = {
  documentType: "invoice" | "credit_note";
  number: string | null;
  issueDate: string | null;
  dueDate: string | null;
  currency: string | null;
  supplierName: string | null;
  supplierCif: string | null;
  customerName: string | null;
  customerCif: string | null;
  totalWithoutVat: string | null;
  vatAmount: string | null;
  totalAmount: string | null;
};

const MAX_XML_BYTES = 15 * 1024 * 1024;

/** Extrage XML-ul facturii din arhiva descărcată (ignoră semnătura `semnatura_*.xml`). */
export function invoiceXmlFromZip(zip: Buffer): string {
  const entry = readZip(zip, MAX_XML_BYTES).find(
    (e) => !e.name.endsWith("/") && e.name.toLowerCase().endsWith(".xml") && !e.name.toLowerCase().includes("semnatura"),
  );
  if (!entry) throw new Error("Arhiva ANAF nu conține XML-ul facturii.");
  return entry.data().toString("utf8");
}

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  parseTagValue: false,
  trimValues: true,
  processEntities: false,
});

type Node = Record<string, unknown> | string | undefined;

function child(node: Node, ...path: string[]): Node {
  let current: unknown = node;
  for (const key of path) {
    if (Array.isArray(current)) current = current[0];
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return Array.isArray(current) ? current[0] : (current as Node);
}

function text(node: Node, ...path: string[]): string | null {
  const value = child(node, ...path);
  const raw =
    typeof value === "string" ? value : value && typeof value === "object" ? value["#text"] : undefined;
  const trimmed = raw == null ? "" : String(raw).trim();
  return trimmed || null;
}

function amount(node: Node, ...path: string[]): string | null {
  const value = text(node, ...path);
  return value && /^-?\d+(\.\d+)?$/.test(value) ? Number(value).toFixed(2) : null;
}

function party(node: Node) {
  const p = child(node, "Party");
  return {
    name:
      text(p, "PartyLegalEntity", "RegistrationName") ??
      text(p, "PartyName", "Name"),
    cif:
      text(p, "PartyTaxScheme", "CompanyID") ??
      text(p, "PartyLegalEntity", "CompanyID") ??
      text(p, "PartyIdentification", "ID"),
  };
}

export function parseInvoiceXml(xml: string): InvoiceSummary {
  const doc = parser.parse(xml) as Record<string, Node>;
  const creditNote = doc.CreditNote !== undefined;
  const root = creditNote ? doc.CreditNote : doc.Invoice;
  if (!root || typeof root !== "object")
    throw new Error("XML-ul nu este o factură UBL (Invoice sau CreditNote).");
  const currency = text(root, "DocumentCurrencyCode");
  const supplier = party(child(root, "AccountingSupplierParty"));
  const customer = party(child(root, "AccountingCustomerParty"));
  // TaxTotal poate apărea de două ori (în moneda facturii și în RON); îl alegem pe cel în moneda documentului.
  const taxTotals = ([] as unknown[]).concat((root as Record<string, unknown>).TaxTotal ?? []);
  const taxTotal =
    taxTotals.find((t) => (child(t as Node, "TaxAmount") as Record<string, unknown> | undefined)?.["@currencyID"] === currency) ??
    taxTotals[0];
  return {
    documentType: creditNote ? "credit_note" : "invoice",
    number: text(root, "ID"),
    issueDate: text(root, "IssueDate"),
    dueDate: text(root, "DueDate") ?? text(root, "PaymentMeans", "PaymentDueDate"),
    currency,
    supplierName: supplier.name,
    supplierCif: supplier.cif,
    customerName: customer.name,
    customerCif: customer.cif,
    totalWithoutVat: amount(root, "LegalMonetaryTotal", "TaxExclusiveAmount"),
    vatAmount: amount(taxTotal as Node, "TaxAmount"),
    totalAmount:
      amount(root, "LegalMonetaryTotal", "TaxInclusiveAmount") ??
      amount(root, "LegalMonetaryTotal", "PayableAmount"),
  };
}
