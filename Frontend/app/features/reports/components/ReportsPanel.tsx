import { useEffect, useState } from "react";
import { day, kindLabels, kindPlural, money } from "@/shared/api";
import { monthlyReport, resourcesReport, type MonthlyReport, type ResourceReport } from "@/features/finance/api";
import { useCompanyFeatures } from "@/features/company/features";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const pct = (v: number) => `${Math.round(v * 100)}%`;
const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat("ro-RO", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(ym + "-01T00:00:00Z"));
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);

/** Venit repartizat vs încasat, pe luni. O singură axă (ambele în RON); tabelul de dedesubt are aceleași cifre. */
function MonthlyChart({ data }: { data: MonthlyReport }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.series.flatMap((s) => [s.revenue, s.collected]));
  return (
    <>
      <div className="bar-chart" role="img" aria-label="Venit și încasări pe luni, în RON">
        {data.series.map((s, i) => (
          <div key={s.month} className="bar-group" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && (
              <div className="bar-tip">
                <strong>{monthLabel(s.month)}</strong>
                <br />Venit: {money(s.revenue)}
                <br />Încasat: {money(s.collected)}
                <br />Ocupare: {pct(s.occupancy)}
              </div>
            )}
            <div className="bars">
              <div className="bar" style={{ height: `${(s.revenue / max) * 100}%` }} />
              <div className="bar alt" style={{ height: `${(s.collected / max) * 100}%` }} />
            </div>
            <small>{monthLabel(s.month)}</small>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        <span><i />Venit (repartizat pe lună)</span>
        <span><i className="alt" />Încasat</span>
      </div>
    </>
  );
}

export function ReportsPanel() {
  const companyFeatures = useCompanyFeatures();
  const [period, setPeriod] = useState({ from: day().slice(0, 8) + "01", to: addDays(day(), 1), kind: "" });
  const [report, setReport] = useState<ResourceReport | null>(null);
  const [monthly, setMonthly] = useState<MonthlyReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setError("");
    resourcesReport(period.from, period.to, period.kind || undefined)
      .then((r) => live && setReport(r))
      .catch((e) => live && setError(errText(e)));
    return () => {
      live = false;
    };
  }, [period]);
  useEffect(() => {
    let live = true;
    monthlyReport(12, period.kind || undefined)
      .then((m) => live && setMonthly(m))
      .catch((e) => live && setError(errText(e)));
    return () => {
      live = false;
    };
  }, [period.kind]);

  return (
    <>
      <section className="panel">
        <div className="booking-filters">
          <label>De la<input type="date" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} /></label>
          <label>Până la (exclusiv)<input type="date" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} /></label>
          {companyFeatures.multiKind && (
            <label>
              Tip
              <select value={period.kind} onChange={(e) => setPeriod({ ...period, kind: e.target.value })}>
                <option value="">Toate</option>
                {companyFeatures.kindOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {report && (
          <div className="finance-kpis">
            <div><small>Venit în perioadă</small><strong>{money(report.totals.revenue)}</strong></div>
            <div><small>Costuri service și daune</small><strong>{money(report.totals.costs)}</strong></div>
            <div><small>Rezultat</small><strong className={report.totals.profit < 0 ? "text-danger" : ""}>{money(report.totals.profit)}</strong></div>
            <div><small>Grad mediu de ocupare</small><strong>{pct(report.totals.occupancy)}</strong></div>
          </div>
        )}
        <p className="muted-note">
          Sume în RON. Venitul unei rezervări se împarte proporțional cu timpul din perioadă, la cursul BNR din ziua începerii.
        </p>
      </section>

      {monthly && (
        <section className="panel">
          <h2>Ultimele 12 luni</h2>
          <MonthlyChart data={monthly} />
          <details>
            <summary>Tabel</summary>
            <div className="table-scroll">
              <table className="report-table">
                <thead><tr><th>Luna</th><th>Venit</th><th>Încasat</th><th>Ocupare</th></tr></thead>
                <tbody>
                  {monthly.series.map((s) => (
                    <tr key={s.month}><td>{monthLabel(s.month)}</td><td>{money(s.revenue)}</td><td>{money(s.collected)}</td><td>{pct(s.occupancy)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      {report && (
        <section className="panel">
          <h2>Pe resursă</h2>
          {Object.keys(report.byKind).length > 1 && (
            <div className="finance-kpis">
              {Object.entries(report.byKind).map(([k, v]) => (
                <div key={k}>
                  <small>{kindPlural[k]} · {v.resources} · ocupare {pct(v.occupancy)}</small>
                  <strong>{money(v.revenue)}</strong>
                </div>
              ))}
            </div>
          )}
          <div className="table-scroll">
            <table className="report-table">
              <thead>
                <tr><th>Resursă</th><th>Rezervări</th><th>Ocupare</th><th>Venit</th><th>Costuri</th><th>Rezultat</th></tr>
              </thead>
              <tbody>
                {[...report.rows].sort((a, b) => b.revenue - a.revenue).map((r) => (
                  <tr key={r.id}>
                    <td>{r.label} <small>· {kindLabels[r.kind]}{r.active ? "" : " · inactivă"}</small></td>
                    <td>{r.bookings}</td>
                    <td>{pct(r.occupancy)}</td>
                    <td>{money(r.revenue)}</td>
                    <td>{r.costs ? money(r.costs) : "—"}</td>
                    <td className={r.profit < 0 ? "text-danger" : ""}>{money(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
