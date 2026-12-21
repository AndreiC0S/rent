import { BadRequestException } from "@nestjs/common";
import type { DurationDiscount, PriceRule, RentalExtra } from "./entities/pricing.entity";
import { billableUnits, type RateUnit } from "./kinds";

/** Toate sumele sunt în subunități (bani / cenți) ale valutei resursei. */
export type PricedResource = {
  id: number;
  kind: string;
  rate: number;
  rateUnit: string;
  currency: string;
  vatRate: number;
  pricesIncludeVat: boolean;
};

export type QuoteLine = {
  type: "rent" | "extra" | "discount";
  label: string;
  qty: number;
  unitPrice: number;
  total: number;
  vatRate: number;
  extraId?: number;
  charge?: string;
};

export type Quote = {
  currency: string;
  unit: RateUnit;
  units: number;
  lines: QuoteLine[];
  rentTotal: number;
  durationDiscount: { percent: number; amount: number } | null;
  extrasTotal: number;
  manualDiscount: number;
  /** De plată, cu TVA. */
  total: number;
  net: number;
  vat: number;
  pricesIncludeVat: boolean;
};

const DAY = 86400_000;
const UNIT_STEP: Record<RateUnit, number> = { hour: 3600_000, day: DAY, night: DAY, week: 7 * DAY, month: 30 * DAY };
const ms = (local: string) => Date.parse(local.replace(" ", "T") + "Z");
const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
/** 1 = luni … 7 = duminică. */
const isoDow = (date: string) => ((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7) + 1;

function scopeRank(rule: { resourceId: number | null; kind: string | null }, r: PricedResource) {
  if (rule.resourceId != null) return rule.resourceId === r.id ? 2 : -1;
  if (rule.kind != null) return rule.kind === r.kind ? 1 : -1;
  return 0;
}

/** Data calendaristică a fiecărei unități facturate (după ea se aleg regulile de sezon). */
function unitDates(unit: RateUnit, startAt: string, units: number) {
  const base = unit === "night" ? ms(startAt.slice(0, 10) + " 00:00:00") : ms(startAt);
  return Array.from({ length: units }, (_, i) => isoDate(base + i * UNIT_STEP[unit]));
}

function ruleFor(rules: PriceRule[], r: PricedResource, date: string) {
  let best: PriceRule | null = null;
  let bestKey: [number, number, number] = [-1, 0, 0];
  for (const rule of rules) {
    if (!rule.active) continue;
    const rank = scopeRank(rule, r);
    if (rank < 0) continue;
    if (rule.fromDate && date < String(rule.fromDate).slice(0, 10)) continue;
    if (rule.toDate && date > String(rule.toDate).slice(0, 10)) continue;
    if (rule.daysOfWeek && !rule.daysOfWeek.split(",").map(Number).includes(isoDow(date))) continue;
    const key: [number, number, number] = [rank, rule.priority, rule.id];
    if (key[0] > bestKey[0] || (key[0] === bestKey[0] && (key[1] > bestKey[1] || (key[1] === bestKey[1] && key[2] > bestKey[2])))) {
      best = rule;
      bestKey = key;
    }
  }
  return best;
}

function priceWith(rule: PriceRule | null, base: number) {
  if (!rule) return base;
  if (rule.mode === "fixed") return Math.max(0, rule.value);
  return Math.max(0, Math.round((base * (100 + rule.value)) / 100));
}

/** TVA-ul unei linii, după cum prețurile includ sau nu TVA. */
function vatOf(amount: number, rate: number, included: boolean) {
  if (!rate) return 0;
  return included ? Math.round(amount - (amount * 100) / (100 + rate)) : Math.round((amount * rate) / 100);
}

export function computeQuote(input: {
  resource: PricedResource;
  startAt: string;
  endAt: string;
  rules: PriceRule[];
  discounts: DurationDiscount[];
  extrasCatalog: RentalExtra[];
  selectedExtras?: { id: number; qty: number }[];
  manualDiscount?: number;
}): Quote {
  const r = input.resource;
  const unit = r.rateUnit as RateUnit;
  const units = billableUnits(unit, input.startAt, input.endAt);
  const lines: QuoteLine[] = [];

  // 1. Chiria, unitate cu unitate, grupată pe prețuri consecutive identice.
  let rentTotal = 0;
  for (const date of unitDates(unit, input.startAt, units)) {
    const rule = ruleFor(input.rules, r, date);
    const price = priceWith(rule, r.rate);
    rentTotal += price;
    const label = rule ? `Chirie · ${rule.name}` : "Chirie";
    const last = lines[lines.length - 1];
    if (last && last.label === label && last.unitPrice === price) {
      last.qty += 1;
      last.total += price;
    } else lines.push({ type: "rent", label, qty: 1, unitPrice: price, total: price, vatRate: r.vatRate });
  }

  // 2. Reducerea pe durată: cea mai specifică, apoi pragul cel mai mare atins.
  let durationDiscount: Quote["durationDiscount"] = null;
  const eligible = input.discounts
    .filter((d) => d.active && scopeRank(d, r) >= 0 && units >= d.minUnits)
    .sort((a, b) => scopeRank(b, r) - scopeRank(a, r) || b.minUnits - a.minUnits);
  if (eligible[0] && eligible[0].percent > 0) {
    const amount = Math.round((rentTotal * eligible[0].percent) / 100);
    durationDiscount = { percent: eligible[0].percent, amount };
    lines.push({
      type: "discount",
      label: `Reducere ${eligible[0].percent}% (de la ${eligible[0].minUnits} unități)`,
      qty: 1,
      unitPrice: -amount,
      total: -amount,
      vatRate: r.vatRate,
    });
  }

  // 3. Extra-urile: doar active, potrivite tipului și în aceeași valută ca resursa.
  let extrasTotal = 0;
  for (const sel of input.selectedExtras ?? []) {
    const extra = input.extrasCatalog.find((e) => e.id === sel.id);
    if (!extra || !extra.active || (extra.kind && extra.kind !== r.kind))
      throw new BadRequestException("Un serviciu suplimentar ales nu este disponibil pentru această resursă.");
    if (extra.currency !== r.currency)
      throw new BadRequestException(`„${extra.name}” are prețul în ${extra.currency}, iar resursa în ${r.currency}.`);
    const qty = Math.trunc(sel.qty);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > extra.maxQty)
      throw new BadRequestException(`Cantitate invalidă pentru „${extra.name}” (maximum ${extra.maxQty}).`);
    const multiplier = extra.charge === "unit" ? units : 1;
    const total = extra.price * qty * multiplier;
    extrasTotal += total;
    lines.push({
      type: "extra",
      label: extra.name,
      qty: qty * multiplier,
      unitPrice: extra.price,
      total,
      vatRate: extra.vatRate,
      extraId: extra.id,
      charge: extra.charge,
    });
  }

  // 4. Reducerea manuală (sumă fixă), plafonată la chirie.
  const afterDuration = rentTotal - (durationDiscount?.amount ?? 0);
  const manualDiscount = Math.min(Math.max(0, Math.round(input.manualDiscount ?? 0)), afterDuration);
  if (manualDiscount > 0)
    lines.push({ type: "discount", label: "Reducere acordată", qty: 1, unitPrice: -manualDiscount, total: -manualDiscount, vatRate: r.vatRate });

  // 5. TVA, linie cu linie (extra-urile pot avea altă cotă).
  const included = r.pricesIncludeVat;
  const vat = lines.reduce((acc, l) => acc + Math.sign(l.total) * vatOf(Math.abs(l.total), l.vatRate, included), 0);
  const sum = lines.reduce((acc, l) => acc + l.total, 0);
  const total = included ? sum : sum + vat;
  return {
    currency: r.currency,
    unit,
    units,
    lines,
    rentTotal,
    durationDiscount,
    extrasTotal,
    manualDiscount,
    total,
    net: total - vat,
    vat,
    pricesIncludeVat: included,
  };
}
