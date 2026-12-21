import { useEffect, useState, type FormEvent } from "react";
import { currencies, localDateTime, money } from "@/shared/api";
import {
  addPayment,
  bookingFinance,
  paymentKindLabels,
  paymentMethodLabels,
  voidPayment,
  type BookingFinance,
  type PaymentKind,
  type PaymentMethod,
} from "../api";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Încasări, restituiri și garanția unei rezervări. */
export function BookingPayments({ bookingId, canWrite }: { bookingId: number; canWrite: boolean }) {
  const [data, setData] = useState<BookingFinance | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    kind: "payment" as PaymentKind,
    method: "cash" as PaymentMethod,
    amount: "",
    currency: "",
    paidAt: localDateTime(),
    rateToRon: "",
    reference: "",
    notes: "",
  });

  const load = () =>
    bookingFinance(bookingId)
      .then((d) => {
        setData(d);
        setForm((f) => ({ ...f, currency: f.currency || d.currency, amount: f.amount || (d.balance > 0 ? String(d.balance) : "") }));
      })
      .catch((e) => setError(errText(e)));
  useEffect(() => {
    setData(null);
    void load();
  }, [bookingId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await addPayment({
        bookingId,
        kind: form.kind,
        method: form.method,
        amount: Number(form.amount),
        currency: form.currency,
        paidAt: form.paidAt,
        rateToRon: form.rateToRon ? Number(form.rateToRon) : undefined,
        reference: form.reference || undefined,
        notes: form.notes || undefined,
      });
      setForm((f) => ({ ...f, amount: "", reference: "", notes: "", rateToRon: "", paidAt: localDateTime() }));
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: number) {
    const reason = window.prompt("Motivul anulării plății:");
    if (!reason || reason.trim().length < 3) return;
    try {
      await voidPayment(id, reason.trim());
      await load();
    } catch (e) {
      setError(errText(e));
    }
  }

  if (!data) return <p>{error || "Se încarcă plățile…"}</p>;
  const cur = data.currency;
  return (
    <div className="vehicle-detail-general booking-detail-general">
      <div className="vehicle-detail-main">
        <h3>Sold</h3>
        <dl className="booking-detail-facts">
          <div><dt>Total rezervare</dt><dd>{money(data.total, cur)}</dd></div>
          <div><dt>Încasat</dt><dd>{money(data.paid, cur)}</dd></div>
          {data.refunded > 0 && <div><dt>Restituit</dt><dd>{money(data.refunded, cur)}</dd></div>}
          <div>
            <dt>Rest de plată</dt>
            <dd><strong className={data.balance > 0 ? "text-danger" : ""}>{money(data.balance, cur)}</strong></dd>
          </div>
          <div><dt>Garanție deținută</dt><dd>{money(data.deposit.outstanding, cur)}</dd></div>
          {data.deposit.retained > 0 && <div><dt>Garanție reținută</dt><dd>{money(data.deposit.retained, cur)}</dd></div>}
        </dl>
        <h3>Mișcări</h3>
        <div className="location-list">
          {data.payments.map((p) => (
            <div key={p.id} className={`location-row${p.voidedAt ? " inactive" : ""}`}>
              <strong>{paymentKindLabels[p.kind]}</strong>
              <span>
                {p.paidAt.replace("T", " ")} · {paymentMethodLabels[p.method]}
                {p.reference ? ` · ${p.reference}` : ""}
                {p.voidedAt ? ` · ANULATĂ: ${p.voidReason}` : ""}
              </span>
              <span>
                {money(p.amount, p.currency)}
                {p.currency !== cur && p.amountBooking != null ? <small> ≈ {money(p.amountBooking, cur)}</small> : null}
              </span>
              <span>{p.currency !== "RON" ? <small>curs {p.rateToRon.toFixed(4)}</small> : null}</span>
              {canWrite && !p.voidedAt ? (
                <button type="button" className="secondary" onClick={() => void cancel(p.id)}>
                  Anulează
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!data.payments.length && <p className="muted-note">Nicio plată înregistrată.</p>}
        </div>
      </div>
      {canWrite && (
        <form className="vehicle-detail-box booking-detail-form" onSubmit={submit}>
          <h3>Înregistrează</h3>
          <div className="grid">
            <label>
              Tip
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as PaymentKind })}>
                {Object.entries(paymentKindLabels).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Metodă
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}>
                {Object.entries(paymentMethodLabels).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Sumă
              <input required type="number" min={0.01} step={0.01} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </label>
            <label>
              Valută
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Data și ora
              <input type="datetime-local" value={form.paidAt} onChange={(e) => setForm({ ...form, paidAt: e.target.value })} />
            </label>
            {form.currency !== "RON" && (
              <label>
                Curs manual (opțional)
                <input type="number" step={0.0001} min={0.0001} placeholder="implicit: BNR" value={form.rateToRon} onChange={(e) => setForm({ ...form, rateToRon: e.target.value })} />
              </label>
            )}
            <label>
              Referință (chitanță, tranzacție)
              <input maxLength={120} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
            </label>
            <label>
              Observații
              <input maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button disabled={busy}>{busy ? "Se salvează…" : "Salvează"}</button>
          </div>
        </form>
      )}
    </div>
  );
}
