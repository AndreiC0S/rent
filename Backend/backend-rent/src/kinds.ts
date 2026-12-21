import { BadRequestException } from "@nestjs/common";

/** Tipurile de resurse închiriabile. Toate trăiesc în tabela fizică `cars` (ID-urile rămân stabile pentru celelalte servicii). */
export const KINDS = ["vehicle", "apartment", "equipment"] as const;
export type Kind = (typeof KINDS)[number];

/** Unitatea în care se exprimă tariful de bază al resursei. */
export const RATE_UNITS = ["hour", "day", "night", "week", "month"] as const;
export type RateUnit = (typeof RATE_UNITS)[number];

export const CURRENCIES = ["RON", "EUR", "USD", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const STATES = ["ready", "service", "inspection"] as const;

export const DEFAULT_UNIT: Record<Kind, RateUnit> = {
  vehicle: "day",
  apartment: "night",
  equipment: "day",
};

/** Documentele cu dată de expirare urmărite pentru fiecare tip. */
export const KIND_DOCS: Record<Kind, readonly string[]> = {
  vehicle: ["rca", "casco", "itp", "rovinieta", "revizie"],
  apartment: ["asigurare", "pad", "autorizatie"],
  equipment: ["asigurare", "iscir", "revizie", "verificare"],
};

/** Documente fără de care resursa nu poate fi folosită legal: doar avertisment la alegere, nu blocaj. */
export const MANDATORY_DOCS: Record<Kind, readonly string[]> = {
  vehicle: ["rca", "itp", "rovinieta"],
  apartment: [],
  equipment: [],
};

type AttrSpec =
  | { type: "text"; label: string; max: number }
  | { type: "int"; label: string; min: number; max: number }
  | { type: "bool"; label: string }
  | { type: "time"; label: string };

/** Câmpurile specifice fiecărui tip, salvate în `cars.attributes`. Vehiculele își păstrează fișa în `car_profiles`. */
export const KIND_ATTRIBUTES: Record<Kind, Record<string, AttrSpec>> = {
  vehicle: {},
  apartment: {
    address: { type: "text", label: "Adresă", max: 300 },
    rooms: { type: "int", label: "Camere", min: 0, max: 50 },
    bedrooms: { type: "int", label: "Dormitoare", min: 0, max: 50 },
    beds: { type: "int", label: "Paturi", min: 0, max: 100 },
    bathrooms: { type: "int", label: "Băi", min: 0, max: 20 },
    maxGuests: { type: "int", label: "Număr maxim de oaspeți", min: 1, max: 100 },
    area: { type: "int", label: "Suprafață (m²)", min: 1, max: 100000 },
    floor: { type: "int", label: "Etaj", min: -5, max: 200 },
    checkInTime: { type: "time", label: "Ora check-in" },
    checkOutTime: { type: "time", label: "Ora check-out" },
    amenities: { type: "text", label: "Facilități", max: 1000 },
    accessInfo: { type: "text", label: "Instrucțiuni de acces", max: 1000 },
  },
  equipment: {
    category: { type: "text", label: "Categorie", max: 120 },
    serialNumber: { type: "text", label: "Serie", max: 120 },
    year: { type: "int", label: "An fabricație", min: 1900, max: 2100 },
    hoursMeter: { type: "int", label: "Ore de funcționare", min: 0, max: 10000000 },
    weightKg: { type: "int", label: "Masă (kg)", min: 0, max: 1000000 },
    powerKw: { type: "int", label: "Putere (kW)", min: 0, max: 100000 },
    operatorAvailable: { type: "bool", label: "Disponibil cu operator" },
    transportRequired: { type: "bool", label: "Necesită transport" },
    specs: { type: "text", label: "Specificații", max: 1000 },
  },
};

export function kindOf(value: unknown): Kind {
  if (!KINDS.includes(value as Kind)) throw new BadRequestException("Tip de resursă invalid.");
  return value as Kind;
}

export function validateAttributes(kind: Kind, input: unknown) {
  if (input == null) return {};
  if (typeof input !== "object" || Array.isArray(input))
    throw new BadRequestException("Atribute invalide.");
  const spec = KIND_ATTRIBUTES[kind];
  const out: Record<string, string | number | boolean> = {};
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    const s = spec[key];
    if (!s || raw === null || raw === "" || raw === undefined) continue;
    if (s.type === "text") {
      if (typeof raw !== "string" || raw.trim().length > s.max)
        throw new BadRequestException(`${s.label}: maximum ${s.max} caractere.`);
      if (raw.trim()) out[key] = raw.trim();
    } else if (s.type === "int") {
      const n = typeof raw === "number" ? raw : typeof raw === "string" && /^-?\d+$/.test(raw.trim()) ? Number(raw) : NaN;
      if (!Number.isSafeInteger(n) || n < s.min || n > s.max)
        throw new BadRequestException(`${s.label} trebuie să fie un număr întreg între ${s.min} și ${s.max}.`);
      out[key] = n;
    } else if (s.type === "bool") {
      out[key] = raw === true || raw === "true";
    } else {
      if (typeof raw !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))
        throw new BadRequestException(`${s.label} este invalidă.`);
      out[key] = raw;
    }
  }
  return out;
}

const UNIT_MS: Record<RateUnit, number> = {
  hour: 3600_000,
  day: 86400_000,
  night: 86400_000,
  week: 7 * 86400_000,
  month: 30 * 86400_000,
};
/** Toleranța la returnare înainte să se factureze o unitate în plus. */
const GRACE_MS: Record<RateUnit, number> = {
  hour: 0,
  day: 3600_000,
  night: 0,
  week: 3600_000,
  month: 3600_000,
};

const ms = (local: string) => Date.parse(local.replace(" ", "T") + "Z");

/**
 * Numărul de unități facturabile între două momente locale „YYYY-MM-DD HH:MM:SS”.
 * Nopțile se numără ca schimbări de dată calendaristică; restul ca intervale începute (cu toleranță).
 */
export function billableUnits(unit: RateUnit, startAt: string, endAt: string) {
  if (unit === "night") {
    const nights = Math.round((ms(endAt.slice(0, 10) + " 00:00:00") - ms(startAt.slice(0, 10) + " 00:00:00")) / 86400_000);
    return Math.max(1, nights);
  }
  const span = ms(endAt) - ms(startAt) - GRACE_MS[unit];
  return Math.max(1, Math.ceil(span / UNIT_MS[unit]));
}

export function durationMs(startAt: string, endAt: string) {
  return ms(endAt) - ms(startAt);
}

/** Eticheta afișată a unei resurse: numele, plus numărul de înmatriculare la vehicule. */
export function resourceLabel(r: { name?: string | null; make?: string | null; model?: string | null; plate?: string | null }) {
  const name = r.name?.trim() || [r.make, r.model].filter(Boolean).join(" ").trim() || "Resursă";
  return r.plate ? `${name} · ${r.plate}` : name;
}
