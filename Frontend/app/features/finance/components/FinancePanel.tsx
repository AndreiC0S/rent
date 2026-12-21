import { useEffect, useState } from "react";
import { currencies, day, money, statuses } from "@/shared/api";
import {
  latestRates,
  listPayments,
  paymentKindLabels,
  paymentMethodLabels,
  receivables,
  refreshRates,
  setManualRate,
  type PaymentPage,
  type Rates,
  type Receivable,
} from "../api";

type View = "registru" | "restante" | "cursuri";
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const firstOfMonth = () => day().slice(0, 8) + "01";

function Journal() {
  const [filters, setFilters] = useState({ from: firstOfMonth(), to: day(), method: "", kind: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaymentPage | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    listPayments({ ...filters, page, pageSize: 50 })
      .then((d) => live && setData(d))
      .catch((e) => live && setError(errText(e)));
    return () => {
      live = false;
    };
  }, [filters, page]);
  const totalRon = data?.sums.reduce((a, s) => a + s.netRon, 0) ?? 0;
  return (
    <section className="panel">
      <div className="booking-filters">
        <label>De la<input type="date" value={filters.from} onChange={(e) => { setFilters({ ...filters, from: e.target.value }); setPage(1); }} /></label>
        <label>Până la<input type="date" value={filters.to} onChange={(e) => { setFilters({ ...filters, to: e.target.value }); setPage(1); }} /></label>
        <label>
          Metodă
          <select value={filters.method} onChange={(e) => { setFilters({ ...filters, method: e.target.value }); setPage(1); }}>
            <option value="">Toate</option>
            {Object.entries(paymentMethodLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label>
          Tip
          <select value={filters.kind} onChange={(e) => { setFilters({ ...filters, kind: e.target.value }); setPage(1); }}>
            <option value="">Toate</option>
            {Object.entries(paymentKindLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <div className="finance-kpis">
            {data.sums.map((s) => (
              <div key={s.method + s.currency}>
                <small>{paymentMethodLabels[s.method]} · {s.currency}</small>
                <strong>{money(s.net, s.currency)}</strong>
              </div>
            ))}
            <div>
              <small>Total net în perioadă (RON)</small>
              <strong>{money(totalRon)}</strong>
            </div>
          </div>
          <div className="table-scroll">
            <table className="report-table">
              <thead>
                <tr><th>Rezervare / client</th><th>Data</th><th>Tip</th><th>Metodă</th><th>Sumă</th><th>RON</th><th>Operator</th></tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} style={p.voidedAt ? { opacity: 0.5, textDecoration: "line-through" } : undefined}>
                    <td>
                      {p.bookingId ? `#${p.bookingId} · ` : ""}{p.customer ?? "—"}
                      {p.label ? <small> · {p.label}</small> : null}
                    </td>
                    <td>{p.paidAt.replace("T", " ")}</td>
                    <td>{paymentKindLabels[p.kind]}</td>
                    <td>{paymentMethodLabels[p.method]}</td>
                    <td>{money(p.amount, p.currency)}</td>
                    <td>{money(p.amountRon)}</td>
                    <td>{p.createdByEmail ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.items.length && <p className="muted-note">Nicio mișcare în perioada aleasă.</p>}
          <div className="pager">
            <button className="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>Înapoi</button>
            <span>Pagina {data.page} din {data.pages}</span>
            <button className="secondary" disabled={page >= data.pages} onClick={() => setPage((n) => n + 1)}>Înainte</button>
          </div>
        </>
      )}
    </section>
  );
}

function Receivables({ openBooking }: { openBooking?: (id: number) => void }) {
  const [data, setData] = useState<{ rows: Receivable[]; totals: { balanceRon: number; overdueRon: number; depositsRon: number } } | null>(null);
  const [error, setError] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  useEffect(() => {
    receivables().then(setData).catch((e) => setError(errText(e)));
  }, []);
  if (!data) return <section className="panel"><p>{error || "Se încarcă…"}</p></section>;
  const rows = data.rows.filter((r) => !onlyOverdue || r.overdue);
  return (
    <section className="panel">
      <div className="finance-kpis">
        <div><small>De încasat (RON, curs azi)</small><strong>{money(data.totals.balanceRon)}</strong></div>
        <div><small>Restanțe (resursa deja predată)</small><strong className={data.totals.overdueRon > 0 ? "text-danger" : ""}>{money(data.totals.overdueRon)}</strong></div>
        <div><small>Garanții deținute (RON)</small><strong>{money(data.totals.depositsRon)}</strong></div>
      </div>
      <label className="checkbox-label">
        <input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} />
        Doar restanțe
      </label>
      <div className="table-scroll">
        <table className="report-table">
          <thead>
            <tr><th>Rezervare</th><th>Perioadă</th><th>Status</th><th>Total</th><th>Încasat</th><th>Rest</th><th>Garanție</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bookingId}>
                <td>
                  {openBooking ? (
                    <button type="button" className="link-button" onClick={() => openBooking(r.bookingId)}>#{r.bookingId}</button>
                  ) : (
                    `#${r.bookingId}`
                  )}{" "}
                  · {r.customer} <small>· {r.label}</small>
                </td>
                <td>{r.startAt.replace("T", " ")} → {r.endAt.replace("T", " ")}</td>
                <td>{statuses[r.status] ?? r.status}</td>
                <td>{money(r.total, r.currency)}</td>
                <td>{money(r.paid, r.currency)}</td>
                <td className={r.overdue ? "text-danger" : ""}>{money(r.balance, r.currency)}</td>
                <td>{r.deposit ? money(r.deposit, r.currency) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="muted-note">Nimic de încasat.</p>}
    </section>
  );
}

function RatesView({ canWrite }: { canWrite: boolean }) {
  const [rates, setRates] = useState<Rates | null>(null);
  const [error, setError] = useState("");
  const [manual, setManual] = useState({ date: day(), currency: "EUR", rate: "" });
  const load = () => latestRates().then(setRates).catch((e) => setError(errText(e)));
  useEffect(() => {
    void load();
  }, []);
  return (
    <section className="panel">
      <div className="client-tools">
        <div>
          <h2>Curs BNR</h2>
          <p>Se preia automat de la BNR de mai multe ori pe zi. Plățile în valută se convertesc la cursul din ziua plății.</p>
        </div>
        {canWrite && (
          <button className="secondary" onClick={() => void refreshRates().then(load).catch((e) => setError(errText(e)))}>
            Actualizează acum
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {rates && (
        <div className="finance-kpis">
          {currencies.filter((c) => c !== "RON").map((c) => (
            <div key={c}>
              <small>1 {c} · {rates[c]?.date ?? "—"}{rates[c]?.source === "manual" ? " · manual" : ""}</small>
              <strong>{rates[c] ? `${rates[c]!.rate.toFixed(4)} lei` : "lipsă"}</strong>
            </div>
          ))}
        </div>
      )}
      {canWrite && (
        <form
          className="grid"
          onSubmit={(e) => {
            e.preventDefault();
            void setManualRate({ date: manual.date, currency: manual.currency, rate: Number(manual.rate) })
              .then(() => {
                setManual({ ...manual, rate: "" });
                return load();
              })
              .catch((err) => setError(errText(err)));
          }}
        >
          <label>Data<input type="date" value={manual.date} max={day()} onChange={(e) => setManual({ ...manual, date: e.target.value })} /></label>
          <label>
            Valută
            <select value={manual.currency} onChange={(e) => setManual({ ...manual, currency: e.target.value })}>
              {currencies.filter((c) => c !== "RON").map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Curs (lei)<input required type="number" step={0.0001} min={0.0001} value={manual.rate} onChange={(e) => setManual({ ...manual, rate: e.target.value })} /></label>
          <div className="actions"><button>Salvează curs manual</button></div>
        </form>
      )}
    </section>
  );
}

export function FinancePanel({ canWrite, openBooking }: { canWrite: boolean; openBooking?: (id: number) => void }) {
  const [view, setView] = useState<View>("registru");
  return (
    <>
      <nav className="booking-tabs" aria-label="Secțiuni încasări">
        <button className={view === "registru" ? "active" : ""} onClick={() => setView("registru")}>Registru</button>
        <button className={view === "restante" ? "active" : ""} onClick={() => setView("restante")}>Restanțe și garanții</button>
        <button className={view === "cursuri" ? "active" : ""} onClick={() => setView("cursuri")}>Curs valutar</button>
      </nav>
      {view === "registru" && <Journal />}
      {view === "restante" && <Receivables openBooking={openBooking} />}
      {view === "cursuri" && <RatesView canWrite={canWrite} />}
    </>
  );
}
