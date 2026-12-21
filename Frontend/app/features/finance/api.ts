import { api, type Currency } from "@/shared/api";

export type PaymentKind = "payment" | "refund" | "deposit_hold" | "deposit_release" | "deposit_retain";
export type PaymentMethod = "cash" | "card" | "transfer" | "online" | "other";

export const paymentKindLabels: Record<PaymentKind, string> = {
  payment: "Încasare",
  refund: "Restituire",
  deposit_hold: "Garanție încasată",
  deposit_release: "Garanție restituită",
  deposit_retain: "Garanție reținută",
};
export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: "Numerar",
  card: "Card",
  transfer: "Transfer bancar",
  online: "Plată online",
  other: "Altă metodă",
};

export type Payment = {
  id: number;
  bookingId: number | null;
  clientId: number | null;
  kind: PaymentKind;
  method: PaymentMethod;
  amount: number;
  currency: Currency;
  rateToRon: number;
  amountRon: number;
  bookingCurrency: Currency | null;
  amountBooking: number | null;
  paidAt: string;
  reference: string | null;
  notes: string | null;
  createdBy: number;
  createdByEmail: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  label: string | null;
  customer: string | null;
};

export type BookingFinance = {
  bookingId: number;
  label: string;
  customer: string;
  status: string;
  currency: Currency;
  total: number;
  paid: number;
  refunded: number;
  balance: number;
  deposit: { held: number; released: number; retained: number; outstanding: number };
  payments: Payment[];
};

export type PaymentPage = {
  items: Payment[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  sums: { method: PaymentMethod; currency: Currency; net: number; netRon: number }[];
};

export type Receivable = {
  bookingId: number;
  status: string;
  customer: string;
  label: string;
  currency: Currency;
  startAt: string;
  endAt: string;
  total: number;
  paid: number;
  balance: number;
  deposit: number;
  overdue: boolean;
};

export type Rates = Record<string, { rate: number; date: string; source: string } | null>;

export const bookingFinance = (id: number) => api<BookingFinance>(`/finance/bookings/${id}`);
export const addPayment = (body: unknown) => api<{ id: number }>("/finance/payments", "POST", body);
export const voidPayment = (id: number, reason: string) => api(`/finance/payments/${id}/void`, "PATCH", { reason });
export const listPayments = (q: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  return api<PaymentPage>(`/finance/payments?${p}`);
};
export const receivables = () =>
  api<{ rows: Receivable[]; totals: { balanceRon: number; overdueRon: number; depositsRon: number } }>("/finance/outstanding");
export const latestRates = () => api<Rates>("/finance/rates");
export const refreshRates = () => api<{ stored: number }>("/finance/rates/refresh", "POST");
export const setManualRate = (body: { date: string; currency: string; rate: number }) => api("/finance/rates", "POST", body);

export type ResourceReportRow = {
  id: number;
  kind: string;
  label: string;
  active: boolean;
  bookings: number;
  revenue: number;
  costs: number;
  profit: number;
  occupancy: number;
};
export type ResourceReport = {
  from: string;
  to: string;
  currency: "RON";
  totals: { revenue: number; costs: number; profit: number; occupancy: number };
  byKind: Record<string, { revenue: number; costs: number; profit: number; occupancy: number; resources: number }>;
  rows: ResourceReportRow[];
};
export type MonthlyReport = { currency: "RON"; series: { month: string; revenue: number; collected: number; occupancy: number }[] };

export const resourcesReport = (from: string, to: string, kind?: string) =>
  api<ResourceReport>(`/finance/reports/resources?from=${from}&to=${to}${kind ? `&kind=${kind}` : ""}`);
export const monthlyReport = (months: number, kind?: string) =>
  api<MonthlyReport>(`/finance/reports/monthly?months=${months}${kind ? `&kind=${kind}` : ""}`);
