import { api, type Currency, type Quote, type ResourceKind } from "@/shared/api";

export type CalendarData = {
  from: string;
  to: string;
  resources: { id: number; kind: ResourceKind; label: string; state: string; locationId: number | null; rateUnit: string }[];
  bookings: {
    id: number;
    vehicle: number;
    status: string;
    startAt: string;
    endAt: string;
    customer: string | null;
    amount: number | null;
    currency: Currency;
    mine: boolean;
  }[];
  blocks: { id: number; vehicle: number; from: string; to: string; reason: string | null }[];
};

export const loadCalendar = (from: string, to: string, kind?: string, locationId?: string) =>
  api<CalendarData>(
    `/rent/calendar?from=${from}&to=${to}${kind ? `&kind=${kind}` : ""}${locationId ? `&locationId=${locationId}` : ""}`,
  );

export type RescheduleBody = { vehicle?: number; from: string; to: string; pickupTime?: string; returnTime?: string };
export const previewReschedule = (id: number, body: RescheduleBody) =>
  api<Quote & { dryRun: true }>(`/rent/bookings/${id}/reschedule`, "PATCH", { ...body, dryRun: true });
export const reschedule = (id: number, body: RescheduleBody) =>
  api<{ ok: true; total: number; currency: Currency }>(`/rent/bookings/${id}/reschedule`, "PATCH", body);
