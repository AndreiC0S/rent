import { api, type DurationDiscount, type PriceRule, type Quote, type RentalExtra } from "@/shared/api";

export const listPriceRules = () => api<PriceRule[]>("/rent/price-rules");
export const savePriceRule = (id: number | null, body: unknown) =>
  api<{ id: number }>("/rent/price-rules" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);
export const deletePriceRule = (id: number) => api(`/rent/price-rules/${id}`, "DELETE");

export const listDurationDiscounts = () => api<DurationDiscount[]>("/rent/duration-discounts");
export const saveDurationDiscount = (id: number | null, body: unknown) =>
  api<{ id: number }>("/rent/duration-discounts" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);
export const deleteDurationDiscount = (id: number) => api(`/rent/duration-discounts/${id}`, "DELETE");

export const listExtras = (kind?: string, currency?: string) => {
  const p = new URLSearchParams();
  if (kind) p.set("kind", kind);
  if (currency) p.set("currency", currency);
  return api<RentalExtra[]>(`/rent/extras${p.size ? "?" + p : ""}`);
};
export const saveExtra = (id: number | null, body: unknown) =>
  api<{ id: number }>("/rent/extras" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);

export type QuoteRequest = {
  vehicle: number;
  from: string;
  to: string;
  pickupTime?: string;
  returnTime?: string;
  extras?: { id: number; qty: number }[];
  discount?: number;
};
/** Doar calculează oferta; nu rezervă și nu golește cache-ul (vezi READ_ONLY_POSTS). */
export const fetchQuote = (body: QuoteRequest) => api<Quote>("/rent/quote", "POST", body);
