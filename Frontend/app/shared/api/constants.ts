/** Threshold (in days) for flagging a vehicle document as "expiring soon" across the app. */
export const DEADLINE_WARNING_DAYS = 21;
export const docs: Record<string, string> = {
  rca: "RCA",
  casco: "CASCO",
  itp: "ITP",
  rovinieta: "Rovinietă",
  revizie: "Revizie",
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
