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
  images: string[];
  details?: Record<string, string | number | null> | null;
  docsExpiringWarning?: string[];
};
export type VehicleBlock = {
  id: number;
  vehicleId: number;
  from: string;
  to: string;
  reason: string | null;
  createdBy: number;
  createdAt: string;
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
  /** Administrator nu e editabil: include mereu toate permisiunile. */
  editable?: boolean;
};
export type DamagePoint = {
  x: number;
  y: number;
  code: string;
  note?: string;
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
  pickupLocation?: string | null;
  pickupAt?: string | null;
  returnKm?: number | null;
  returnFuel?: number | null;
  returnNotes?: string | null;
  returnLocation?: string | null;
  returnAt?: string | null;
  pickupDamagePoints?: DamagePoint[];
  returnDamagePoints?: DamagePoint[];
  status: string;
  amount: number;
};
