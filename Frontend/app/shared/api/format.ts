export const day = (d = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(d);
export const nextDay = (d: string) =>
  new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);
export const money = (n: number, currency: string = "RON") =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: currency || "RON" }).format(
    n,
  );
/** „120,00 RON / zi”. */
export const rateText = (rate: number, currency: string, unit: string, unitLabel: Record<string, string>) =>
  `${money(rate, currency)} / ${unitLabel[unit] ?? unit}`;
export const localDateTime = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .replace(" ", "T");
