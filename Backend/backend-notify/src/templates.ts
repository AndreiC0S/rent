/** Șabloanele implicite. Se creează la prima pornire și apoi se pot edita prin API. */
export const DEFAULT_TEMPLATES: Record<string, { subject: string; body: string; vars: string[] }> = {
  "booking.confirmed": {
    subject: "Rezervarea #{{booking.id}} este confirmată",
    body: `Bună ziua, {{client.name}},

Rezervarea dumneavoastră a fost confirmată:
- {{resource.name}}
- de la {{booking.start}} până la {{booking.end}}
- total: {{booking.total}}

{{company.name}}
{{company.phone}}`,
    vars: ["booking.id", "client.name", "resource.name", "booking.start", "booking.end", "booking.total", "company.name", "company.phone"],
  },
  "booking.pickup_reminder": {
    subject: "Reamintire: preluarea de mâine, rezervarea #{{booking.id}}",
    body: `Bună ziua, {{client.name}},

Vă reamintim că preluarea pentru {{resource.name}} este programată pe {{booking.start}}.
Locație: {{location.name}} {{location.address}}

{{company.name}}`,
    vars: ["booking.id", "client.name", "resource.name", "booking.start", "location.name", "location.address", "company.name"],
  },
  "booking.return_reminder": {
    subject: "Reamintire: returnarea, rezervarea #{{booking.id}}",
    body: `Bună ziua, {{client.name}},

Vă reamintim că returnarea pentru {{resource.name}} este programată pe {{booking.end}}.

{{company.name}}`,
    vars: ["booking.id", "client.name", "resource.name", "booking.end", "company.name"],
  },
  "payment.received": {
    subject: "Am primit plata pentru rezervarea #{{booking.id}}",
    body: `Bună ziua, {{client.name}},

Am înregistrat plata de {{payment.amount}} pentru rezervarea #{{booking.id}} ({{resource.name}}).
Rest de plată: {{booking.balance}}

Vă mulțumim,
{{company.name}}`,
    vars: ["booking.id", "client.name", "resource.name", "payment.amount", "booking.balance", "company.name"],
  },
  "docs.expiring": {
    subject: "Documente care expiră în următoarele {{days}} zile",
    body: `Documentele de mai jos expiră curând sau au expirat:

{{list}}`,
    vars: ["days", "list"],
  },
};

export function render(text: string, vars: Record<string, unknown>) {
  return text.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key: string) => {
    const v = vars[key];
    return v == null ? "" : String(v);
  });
}
