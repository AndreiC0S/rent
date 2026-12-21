import { useEffect, useState } from "react";
import { money, unitLabels, unitPlural, type Car, type Quote, type QuoteLine, type RentalExtra } from "@/shared/api";
import { fetchQuote, listExtras } from "@/features/fleet/pricing-api";

export type QuoteSelection = {
  extras: Record<number, number>;
  discount: string;
  notes: string;
};
export const emptySelection = (): QuoteSelection => ({ extras: {}, discount: "", notes: "" });

export const selectedExtras = (s: QuoteSelection) =>
  Object.entries(s.extras)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ id: Number(id), qty }));

/** Tabelul cu liniile unei oferte sau ale unei rezervări salvate. */
export function QuoteLines({ lines, currency, totals }: { lines: QuoteLine[]; currency: string; totals: { total: number; vat: number; included: boolean } }) {
  return (
    <table>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i}>
            <td>{l.label}</td>
            <td>{l.type === "discount" ? "" : `${l.qty} × ${money(l.unitPrice, currency)}`}</td>
            <td>{money(l.total, currency)}</td>
          </tr>
        ))}
        <tr>
          <td>{totals.included ? "din care TVA" : "TVA"}</td>
          <td />
          <td>{money(totals.vat, currency)}</td>
        </tr>
        <tr className="quote-total">
          <td>Total de plată</td>
          <td />
          <td>{money(totals.total, currency)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/**
 * Extra-urile disponibile pentru resursa aleasă + oferta calculată de server (sezoane, reduceri, TVA).
 * Recalculează la fiecare schimbare, cu o mică întârziere.
 */
export function BookingQuote({
  resource,
  from,
  to,
  pickupTime,
  returnTime,
  canDiscount,
  value,
  onChange,
}: {
  resource: Car;
  from: string;
  to: string;
  pickupTime: string;
  returnTime: string;
  canDiscount: boolean;
  value: QuoteSelection;
  onChange: (next: QuoteSelection) => void;
}) {
  const [extras, setExtras] = useState<RentalExtra[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listExtras(resource.kind, resource.currency)
      .then((rows) => live && setExtras(rows.filter((x) => x.active)))
      .catch(() => live && setExtras([]));
    return () => {
      live = false;
    };
  }, [resource.id, resource.kind, resource.currency]);

  const extrasKey = JSON.stringify(selectedExtras(value));
  useEffect(() => {
    let live = true;
    setError("");
    const timer = window.setTimeout(() => {
      fetchQuote({
        vehicle: resource.id,
        from,
        to,
        pickupTime,
        returnTime,
        extras: selectedExtras(value),
        discount: canDiscount && value.discount ? Number(value.discount) : undefined,
      })
        .then((q) => live && setQuote(q))
        .catch((e) => {
          if (!live) return;
          setQuote(null);
          setError(e instanceof Error ? e.message : String(e));
        });
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [resource.id, from, to, pickupTime, returnTime, extrasKey, value.discount, canDiscount]);

  return (
    <div className="quote-box">
      {extras.length > 0 && (
        <div className="extras-picker">
          <strong>Servicii suplimentare</strong>
          {extras.map((x) => (
            <label key={x.id}>
              <span>
                {x.name} · {money(x.price, x.currency)} {x.charge === "unit" ? `/ ${unitLabels[resource.rateUnit]}` : "/ rezervare"}
              </span>
              {x.maxQty > 1 ? (
                <input
                  type="number"
                  min={0}
                  max={x.maxQty}
                  value={value.extras[x.id] ?? 0}
                  onChange={(e) =>
                    onChange({ ...value, extras: { ...value.extras, [x.id]: Math.max(0, Math.min(x.maxQty, Number(e.target.value) || 0)) } })
                  }
                />
              ) : (
                <input
                  type="checkbox"
                  checked={(value.extras[x.id] ?? 0) > 0}
                  onChange={(e) => onChange({ ...value, extras: { ...value.extras, [x.id]: e.target.checked ? 1 : 0 } })}
                />
              )}
            </label>
          ))}
        </div>
      )}
      <div className="grid">
        {canDiscount && (
          <label>
            Reducere acordată ({resource.currency})
            <input type="number" min={0} step={0.01} value={value.discount} onChange={(e) => onChange({ ...value, discount: e.target.value })} />
          </label>
        )}
        <label>
          Observații rezervare
          <input maxLength={1000} value={value.notes} onChange={(e) => onChange({ ...value, notes: e.target.value })} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {quote && (
        <>
          <p className="muted-note">
            {quote.units} {quote.units === 1 ? unitLabels[quote.unit] : unitPlural[quote.unit]} ·{" "}
            {quote.startAt.slice(0, 16)} → {quote.endAt.slice(0, 16)}
          </p>
          <QuoteLines lines={quote.lines} currency={quote.currency} totals={{ total: quote.total, vat: quote.vat, included: quote.pricesIncludeVat }} />
        </>
      )}
    </div>
  );
}
