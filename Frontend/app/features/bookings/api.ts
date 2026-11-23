import { api, type Booking } from "@/shared/api";

export const listBookings = () => api<Booking[]>("/rent/bookings");
export const createBooking = (body: unknown) =>
  api("/rent/bookings", "POST", body);
export const updateBooking = (id: number, body: unknown) =>
  api("/rent/bookings/" + id, "PATCH", body);
