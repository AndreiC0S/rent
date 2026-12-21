/**
 * Factură UBL 2.1 conformă CIUS-RO, folosită doar pentru a pune o factură în SPV-ul de TEST.
 * Vânzătorul și cumpărătorul sunt firma însăși, cu o singură linie.
 */
export const COUNTY_CODES = [
  "AB", "AR", "AG", "BC", "BH", "BN", "BT", "BV", "BR", "B", "BZ", "CS", "CL", "CJ", "CT", "CV", "DB", "DJ", "GL", "GR", "GJ",
  "HR", "HD", "IL", "IS", "IF", "MM", "MH", "MS", "NT", "OT", "PH", "SM", "SJ", "SB", "SV", "TR", "TM", "TL", "VS", "VL", "VN",
].map((c) => `RO-${c}`);

export type TestInvoiceInput = {
  number: string;
  issueDate: string;
  dueDate: string;
  name: string;
  cif: string;
  registrationNumber: string | null;
  county: string;
  city: string;
  street: string;
  vatPayer: boolean;
  vatRate: number;
  description: string;
  quantity: number;
  price: number;
};

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const qty = (n: number) => String(Math.round(n * 1000) / 1000);
const CUR = 'currencyID="RON"';

export function buildTestInvoice(x: TestInvoiceInput) {
  const line = Math.round(x.quantity * x.price * 100) / 100;
  const vat = x.vatPayer ? Math.round(line * x.vatRate) / 100 : 0;
  // Neplătitor de TVA: categoria O („nu face obiectul TVA”), fără cotă și cu motivul VATEX-EU-O.
  const category = x.vatPayer
    ? `<cbc:ID>S</cbc:ID><cbc:Percent>${x.vatRate}</cbc:Percent>`
    : `<cbc:ID>O</cbc:ID>`;
  const exemption = x.vatPayer ? "" : `<cbc:TaxExemptionReasonCode>VATEX-EU-O</cbc:TaxExemptionReasonCode>`;
  const party = `<cac:Party>
      <cac:PostalAddress>
        <cbc:StreetName>${esc(x.street)}</cbc:StreetName>
        <cbc:CityName>${esc(x.city)}</cbc:CityName>
        <cbc:CountrySubentity>${esc(x.county)}</cbc:CountrySubentity>
        <cac:Country><cbc:IdentificationCode>RO</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${
        x.vatPayer
          ? `
      <cac:PartyTaxScheme><cbc:CompanyID>RO${esc(x.cif)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>`
          : ""
      }
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${esc(x.name)}</cbc:RegistrationName>
        <cbc:CompanyID>${esc(x.vatPayer ? x.registrationNumber || x.cif : x.cif)}</cbc:CompanyID>
      </cac:PartyLegalEntity>
    </cac:Party>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1</cbc:CustomizationID>
  <cbc:ID>${esc(x.number)}</cbc:ID>
  <cbc:IssueDate>${x.issueDate}</cbc:IssueDate>
  <cbc:DueDate>${x.dueDate}</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>Factura de test - mediul de test ANAF, fara efect fiscal.</cbc:Note>
  <cbc:DocumentCurrencyCode>RON</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    ${party}
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    ${party}
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount ${CUR}>${money(vat)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount ${CUR}>${money(line)}</cbc:TaxableAmount>
      <cbc:TaxAmount ${CUR}>${money(vat)}</cbc:TaxAmount>
      <cac:TaxCategory>${category}${exemption}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount ${CUR}>${money(line)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount ${CUR}>${money(line)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount ${CUR}>${money(line + vat)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount ${CUR}>${money(line + vat)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="H87">${qty(x.quantity)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount ${CUR}>${money(line)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${esc(x.description)}</cbc:Name>
      <cac:ClassifiedTaxCategory>${category}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount ${CUR}>${money(x.price)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>
`;
  return { xml, net: line, vat, total: line + vat };
}
