// Teste unitare pentru motorul de preț (fără bază de date). Rulează: npm run test:unit
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
test("motorul de preț: sezoane, reduceri, extra-uri, TVA, unități", () => {
  const { computeQuote } = require("../backend-rent/dist/pricing.js");
  const assert = require("node:assert/strict");
  const car = { id: 1, kind: "vehicle", rate: 10000, rateUnit: "day", currency: "RON", vatRate: 21, pricesIncludeVat: true };
  const R = (o) => ({ id: 1, name: "R", resourceId: null, kind: null, fromDate: null, toDate: null, daysOfWeek: null, mode: "percent", value: 0, priority: 0, active: true, ...o });
  const base = { rules: [], discounts: [], extrasCatalog: [] };
  // 1. simplu: 3 zile × 100 = 300, TVA inclus
  let q = computeQuote({ ...base, resource: car, startAt: "2027-01-04 09:00:00", endAt: "2027-01-07 09:00:00" });
  assert.equal(q.units, 3); assert.equal(q.total, 30000); assert.equal(q.vat, Math.round(30000 - 30000 * 100 / 121));
  // toleranță 1h: 09:59 tot 3 zile, 10:01 → 4
  assert.equal(computeQuote({ ...base, resource: car, startAt: "2027-01-04 09:00:00", endAt: "2027-01-07 09:59:00" }).units, 3);
  assert.equal(computeQuote({ ...base, resource: car, startAt: "2027-01-04 09:00:00", endAt: "2027-01-07 10:01:00" }).units, 4);
  // 2. weekend +20% global; duminică fix 500 pe resursă (mai specific)
  q = computeQuote({ ...base, resource: car, startAt: "2027-01-07 09:00:00", endAt: "2027-01-11 09:00:00",
    rules: [R({ id: 1, name: "Weekend", daysOfWeek: "6,7", value: 20 }), R({ id: 2, name: "Weekend VIP", resourceId: 1, daysOfWeek: "7", mode: "fixed", value: 50000 })] });
  assert.equal(q.rentTotal, 10000 + 10000 + 12000 + 50000);
  // 3. reducere 10% de la 3 unități, extra pe zi și pe rezervare, reducere manuală, prețuri fără TVA
  const net = { ...car, pricesIncludeVat: false };
  q = computeQuote({ resource: net, startAt: "2027-01-04 09:00:00", endAt: "2027-01-08 09:00:00", rules: [],
    discounts: [{ id: 1, resourceId: null, kind: null, minUnits: 3, percent: 10, active: true }, { id: 2, resourceId: null, kind: "vehicle", minUnits: 7, percent: 20, active: true }],
    extrasCatalog: [{ id: 5, name: "Scaun copil", kind: "vehicle", price: 1500, currency: "RON", charge: "unit", vatRate: 21, maxQty: 2, active: true },
                    { id: 6, name: "Curățenie", kind: null, price: 5000, currency: "RON", charge: "booking", vatRate: 21, maxQty: 1, active: true }],
    selectedExtras: [{ id: 5, qty: 2 }, { id: 6, qty: 1 }], manualDiscount: 1000 });
  // 4 zile: chirie 400, -10% = -40, scaune 2×4×15 = 120, curățenie 50, manual -10 → net 520, TVA 109,20
  assert.equal(q.units, 4); assert.equal(q.durationDiscount.amount, 4000); assert.equal(q.extrasTotal, 17000);
  assert.equal(q.net, 52000); assert.equal(q.vat, 10920); assert.equal(q.total, 62920);
  // 4. apartament: check-in 14:00, check-out 11:00 → 2 nopți la tarif de vară
  const apt = { id: 2, kind: "apartment", rate: 2500, rateUnit: "night", currency: "EUR", vatRate: 9, pricesIncludeVat: true };
  q = computeQuote({ ...base, resource: apt, startAt: "2027-07-01 14:00:00", endAt: "2027-07-03 11:00:00",
    rules: [R({ name: "Vară", kind: "apartment", fromDate: "2027-06-15", toDate: "2027-08-31", mode: "fixed", value: 4000 })] });
  assert.equal(q.units, 2); assert.equal(q.total, 8000); assert.equal(q.currency, "EUR");
  // 5. extra în altă valută → eroare
  assert.throws(() => computeQuote({ ...base, resource: apt, startAt: "2027-07-01 14:00:00", endAt: "2027-07-03 11:00:00",
    extrasCatalog: [{ id: 6, name: "Curățenie", kind: null, price: 5000, currency: "RON", charge: "booking", vatRate: 21, maxQty: 1, active: true }], selectedExtras: [{ id: 6, qty: 1 }] }));
  // 6. utilaj pe ore: 08:00–13:30 → 6 ore
  const eq = { id: 3, kind: "equipment", rate: 8000, rateUnit: "hour", currency: "RON", vatRate: 21, pricesIncludeVat: false };
  q = computeQuote({ ...base, resource: eq, startAt: "2027-03-02 08:00:00", endAt: "2027-03-02 13:30:00" });
  assert.equal(q.units, 6); assert.equal(q.net, 48000);
  
});
