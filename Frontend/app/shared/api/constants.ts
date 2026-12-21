/** Threshold (in days) for flagging a vehicle document as "expiring soon" across the app. */
export const DEADLINE_WARNING_DAYS = 21;
/** Etichetele tuturor documentelor cu expirare, pentru orice tip de resursă. */
export const docs: Record<string, string> = {
  rca: "RCA",
  casco: "CASCO",
  itp: "ITP",
  rovinieta: "Rovinietă",
  revizie: "Revizie",
  asigurare: "Asigurare",
  pad: "Poliță PAD",
  autorizatie: "Autorizație / clasificare",
  iscir: "Autorizare ISCIR",
  verificare: "Verificare tehnică periodică",
};
/** Documentele urmărite pe fiecare tip (oglinda KIND_DOCS din backend-rent). */
export const kindDocs: Record<string, string[]> = {
  vehicle: ["rca", "casco", "itp", "rovinieta", "revizie"],
  apartment: ["asigurare", "pad", "autorizatie"],
  equipment: ["asigurare", "iscir", "revizie", "verificare"],
};
export const kindLabels: Record<string, string> = {
  vehicle: "Vehicul",
  apartment: "Apartament",
  equipment: "Utilaj",
};
export const kindPlural: Record<string, string> = {
  vehicle: "Vehicule",
  apartment: "Apartamente",
  equipment: "Utilaje",
};
export const unitLabels: Record<string, string> = {
  hour: "oră",
  day: "zi",
  night: "noapte",
  week: "săptămână",
  month: "lună",
};
export const unitPlural: Record<string, string> = {
  hour: "ore",
  day: "zile",
  night: "nopți",
  week: "săptămâni",
  month: "luni",
};
export const currencies = ["RON", "EUR", "USD", "GBP"] as const;
/** Starea tehnică afișată diferit pe tip: la apartamente „verificare” înseamnă curățenie. */
export const kindStateLabels: Record<string, Record<string, string>> = {
  vehicle: { ready: "Disponibil", service: "În service", inspection: "Necesită verificare" },
  apartment: { ready: "Pregătit", service: "Indisponibil (lucrări)", inspection: "Necesită curățenie" },
  equipment: { ready: "Disponibil", service: "În service", inspection: "Necesită verificare" },
};
export const rights: Record<string, string> = {
  "dashboard.view": "Vizualizare dashboard",
  "bookings.view": "Vizualizare rezervări",
  "bookings.create": "Creare rezervări",
  "bookings.manage": "Administrare predări și retururi",
  "fleet.view": "Vizualizare flotă",
  "fleet.write": "Editare flotă",
  "documents.view": "Vizualizare documente și contracte",
  "documents.write": "Template-uri și generare contracte",
  "clients.view": "Vizualizare clienți",
  "clients.write": "Editare clienți și conturi bancare",
  "accounts.manage": "Administrare conturi",
  "users.manage": "Creare și editare utilizatori",
  "roles.manage": "Creare și editare roluri",
  "passwords.manage": "Aprobare cereri de schimbare parolă",
  "company.view": "Vizualizare date firmă",
  "company.write": "Editare date firmă",
  "maintenance.view": "Vizualizare întreținere și daune",
  "maintenance.write": "Înregistrare service și daune",
  "efactura.view": "Vizualizare facturi eFactura",
  "efactura.write": "Conectare ANAF și preluare facturi eFactura",
  "finance.view": "Vizualizare încasări, solduri și garanții",
  "finance.write": "Înregistrare încasări, restituiri și garanții",
  "reports.view": "Vizualizare rapoarte",
  "notifications.manage": "Administrare notificări email",
};
export const roleRights: Record<string, string[]> = {
  client: ["bookings.view", "bookings.create"],
  agent: [
    "dashboard.view",
    "bookings.view",
    "bookings.create",
    "bookings.manage",
    "fleet.view",
    "documents.view",
    "documents.write",
    "clients.view",
    "clients.write",
  ],
  administrator: Object.keys(rights),
  custom: [],
};
export const damageCodes: Record<string, string> = {
  S: "Zgârietură",
  OX: "Oxidare",
  PC: "Lovitură vopsea",
  GS: "Zgârietură geam",
  D: "Îndoitură",
  WS: "Pată de apă",
  SW: "Vârtejuri",
  DS: "Zgârietură adâncă",
  C: "Crăpătură",
  DM: "Daună",
};
export const statuses: Record<string, string> = {
  confirmed: "Confirmată",
  active: "În derulare",
  returned: "Returnată",
  completed: "Finalizată",
  cancelled: "Anulată",
  no_show: "Client absent",
};
