export type Actor = {
  id: number;
  email: string;
  role: string;
  permissions: string[];
  extras?: string[];
  active?: boolean;
};
export type Car = {
  id: number;
  make: string;
  model: string;
  plate: string;
  rate: number;
  state: string;
  docs: Record<string, string | null>;
  details?: Record<string, string | number | null> | null;
};
export type ClientKind = "individual" | "company";
export type Client = {
  kind: ClientKind | null;
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
};
export type AccessRole = {
  id: number;
  code: string;
  label: string;
  permissions: string[];
  systemRole: boolean;
};
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};
export type Booking = {
  owner: number;
  clientId: number | null;
  creatorEmail: string | null;
  createdAt: string | null;
  id: number;
  vehicle: number;
  make: string;
  model: string;
  plate: string;
  customer: string;
  start: string;
  finish: string;
  pickupTime?: string;
  returnTime?: string;
  pickupKm?: number | null;
  pickupFuel?: number | null;
  pickupNotes?: string | null;
  pickupAt?: string | null;
  status: string;
  amount: number;
};
