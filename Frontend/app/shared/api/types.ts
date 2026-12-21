export type Actor = {
  id: number;
  email: string;
  role: string;
  permissions: string[];
  extras?: string[];
  active?: boolean;
};
export type ResourceKind = "vehicle" | "apartment" | "equipment";
export type RateUnit = "hour" | "day" | "night" | "week" | "month";
export type Currency = "RON" | "EUR" | "USD" | "GBP";
/** O resursă închiriabilă (vehicul, apartament sau utilaj). Numele „Car” a rămas din versiunea doar cu mașini. */
export type Car = {
  id: number;
  kind: ResourceKind;
  name: string;
  /** Numele + numărul de înmatriculare (la vehicule). */
  label: string;
  make: string;
  model: string;
  /** Gol la resursele care nu sunt vehicule. */
  plate: string;
  rate: number;
  rateUnit: RateUnit;
  currency: Currency;
  vatRate: number;
  pricesIncludeVat: boolean;
  locationId: number | null;
  locationName: string | null;
  state: string;
  active: boolean;
  docs: Record<string, string | null>;
  images: string[];
  attributes: Record<string, string | number | boolean>;
  details?: Record<string, string | number | null> | null;
  docsExpiringWarning?: string[];
  estimate?: { units: number; unit: RateUnit; total: number; currency: Currency };
};
export type RentLocation = {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  resources: number;
};
export type AttributeSpec =
  | { type: "text"; label: string; max: number }
  | { type: "int"; label: string; min: number; max: number }
  | { type: "bool"; label: string }
  | { type: "time"; label: string };
export type ResourceMeta = {
  kinds: ResourceKind[];
  rateUnits: RateUnit[];
  currencies: Currency[];
  docs: Record<ResourceKind, string[]>;
  mandatoryDocs: Record<ResourceKind, string[]>;
  attributes: Record<ResourceKind, Record<string, AttributeSpec>>;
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
  kind: ResourceKind;
  name: string;
  label: string;
  make: string;
  model: string;
  plate: string;
  locationId?: number | null;
  customer: string;
  /** Momentele exacte, „YYYY-MM-DDTHH:MM”. */
  startAt: string;
  endAt: string;
  currency: Currency;
  rateUnit: RateUnit;
  units: number;
  rentAmount?: number | null;
  extrasAmount?: number;
  discountAmount?: number;
  vatAmount?: number;
  priceLines?: QuoteLine[];
  notes?: string | null;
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
export type PriceRule = {
  id: number;
  name: string;
  resourceId: number | null;
  kind: ResourceKind | null;
  fromDate: string | null;
  toDate: string | null;
  daysOfWeek: number[] | null;
  mode: "fixed" | "percent";
  value: number;
  priority: number;
  active: boolean;
};
export type DurationDiscount = {
  id: number;
  resourceId: number | null;
  kind: ResourceKind | null;
  minUnits: number;
  percent: number;
  active: boolean;
};
export type RentalExtra = {
  id: number;
  name: string;
  kind: ResourceKind | null;
  price: number;
  currency: Currency;
  charge: "booking" | "unit";
  vatRate: number;
  maxQty: number;
  active: boolean;
};
export type QuoteLine = {
  type: "rent" | "extra" | "discount";
  label: string;
  qty: number;
  unitPrice: number;
  total: number;
  vatRate: number;
  extraId?: number;
};
export type Quote = {
  currency: Currency;
  unit: RateUnit;
  units: number;
  lines: QuoteLine[];
  rentTotal: number;
  durationDiscount: { percent: number; amount: number } | null;
  extrasTotal: number;
  manualDiscount: number;
  total: number;
  net: number;
  vat: number;
  pricesIncludeVat: boolean;
  startAt: string;
  endAt: string;
};
