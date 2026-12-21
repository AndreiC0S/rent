import type { CSSProperties, ReactNode } from "react";
import { day, money, statuses, DEADLINE_WARNING_DAYS, type Actor, type Booking } from "@/shared/api";
import type { Tab } from "@/features/shell/types";
import type { Deadline } from "@/features/documents/components/DocumentsPanel";
import { writeFleetView } from "@/features/fleet/components/FleetHub";
import { BookingOrigin } from "./BookingOrigin";

function MetricIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

type Props = {
  bookings: Booking[];
  fleet: {
    total: number;
    available: number;
    service: number;
    rented: number;
  };
  users: Actor[];
  showUsers: boolean;
  clientCount: number;
  deadlines: Deadline[];
  navigate: (tab: Tab) => void;
};

export function Dashboard({
  bookings,
  fleet,
  users,
  showUsers,
  clientCount,
  deadlines,
  navigate,
}: Props) {
  const today = day();
  const active = bookings.filter((b) => b.status === "active");
  const ready = fleet.available,
    service = fleet.service,
    rented = fleet.rented;
  const occupancy = fleet.total ? Math.round((rented / fleet.total) * 100) : 0;
  const revenue = bookings
    .filter((b) => b.status !== "cancelled")
    .reduce((sum, b) => sum + b.amount, 0);
  const recent = [...bookings].sort((a, b) => b.id - a.id).slice(0, 5);
  const pickups = bookings.filter(
    (b) => b.status === "confirmed" && b.start === today,
  );
  const returns = active.filter((b) => b.finish <= today);
  const chartDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.parse(today) - (6 - index) * 86400000)
      .toISOString()
      .slice(0, 10);
    return {
      date,
      label: new Intl.DateTimeFormat("ro-RO", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(new Date(date + "T12:00:00Z")),
      value: bookings.filter((b) => b.createdAt?.slice(0, 10) === date).length,
    };
  });
  const maxChart = Math.max(1, ...chartDays.map((item) => item.value));
  const chartTotal = chartDays.reduce((total, item) => total + item.value, 0);
  const upcomingDocs = deadlines.filter((d) => d.days <= DEADLINE_WARNING_DAYS).slice(0, 5);
  const goToDocuments = () => {
    writeFleetView("documente");
    navigate("Flotă");
  };
  return (
    <>
      <div className="metrics">
        <button onClick={() => navigate("Rezervări")}>
          <span className="metric-icon is-green">
            <MetricIcon>
              <rect x="3" y="6" width="18" height="13" rx="2" />
              <path d="M3 10h18M16 14.5h2" />
            </MetricIcon>
          </span>
          <span>
            Venituri estimate
            <strong>{money(revenue)}</strong>
            <small>{bookings.length} rezervări înregistrate</small>
          </span>
        </button>
        <button onClick={() => navigate("Rezervări")}>
          <span className="metric-icon">
            <MetricIcon>
              <rect x="3.5" y="5" width="17" height="15" rx="2" />
              <path d="M8 3.5v3M16 3.5v3M3.5 10h17M9 15l2 2 4-4" />
            </MetricIcon>
          </span>
          <span>
            Rezervări active
            <strong>{active.length}</strong>
            <small>{pickups.length} preluări astăzi</small>
          </span>
        </button>
        <button onClick={() => navigate("Flotă")}>
          <span className="metric-icon is-violet">
            <MetricIcon>
              <path d="M5 16.5h14" />
              <path d="M3.5 16.5v-2.8a2 2 0 0 1 .9-1.7l1.6-1 1.6-3.2a1.5 1.5 0 0 1 1.3-.8h6.2a1.5 1.5 0 0 1 1.3.8l1.6 3.2 1.6 1a2 2 0 0 1 .9 1.7v2.8" />
              <circle cx="7.5" cy="16.5" r="1.8" />
              <circle cx="16.5" cy="16.5" r="1.8" />
            </MetricIcon>
          </span>
          <span>
            Mașini disponibile
            <strong>{ready}</strong>
            <small>din {fleet.total} vehicule</small>
          </span>
        </button>
        <button onClick={() => navigate("Flotă")}>
          <span className="metric-icon is-amber">
            <MetricIcon>
              <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12Z" />
              <path d="M15 3.9A8.5 8.5 0 0 1 20.1 9H15Z" />
            </MetricIcon>
          </span>
          <span>
            Grad de ocupare
            <strong>{occupancy}%</strong>
            <small>{service} vehicule în service</small>
          </span>
        </button>
      </div>
      <div className="quick-stats">
        <button onClick={() => navigate("Clienți")}>
          <span>Clienți înregistrați</span>
          <strong>{clientCount}</strong>
        </button>
        {showUsers && (
          <button onClick={() => navigate("Conturi")}>
            <span>Utilizatori ai platformei</span>
            <strong>{users.length}</strong>
          </button>
        )}
      </div>
      <div className="dashboard-grid dashboard-charts">
        <section className="panel chart-card">
          <div className="panel-title">
            <div>
              <h2>Evoluția rezervărilor</h2>
              <p>Rezervări create zilnic</p>
            </div>
            <span className="chart-period">Ultimele 7 zile</span>
          </div>
          <div className="chart-summary">
            <strong>{chartTotal}</strong>
            <span>rezervări în această perioadă</span>
          </div>
          <div
            className="booking-chart"
            role="img"
            aria-label="Evoluția rezervărilor în ultimele șapte zile"
          >
            {chartDays.map((item, index) => (
              <div
                className={`booking-chart-column${index === chartDays.length - 1 ? " is-today" : ""}`}
                key={item.date}
                title={`${item.label}: ${item.value} rezervări`}
              >
                <span className="booking-chart-value">{item.value}</span>
                <div className="booking-chart-track">
                  <i
                    className={item.value === 0 ? "is-empty" : ""}
                    style={{
                      height: `${item.value === 0 ? 4 : Math.max(12, (item.value / maxChart) * 100)}%`,
                    }}
                  />
                </div>
                <span className="booking-chart-label">
                  {index === chartDays.length - 1 ? "Astăzi" : item.label}
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel fleet-card">
          <h2>Status flotă</h2>
          <div className="fleet-summary">
            <div
              className="fleet-donut"
              style={
                {
                  "--rented": `${fleet.total ? (rented / fleet.total) * 100 : 0}%`,
                  "--available": `${fleet.total ? ((rented + ready) / fleet.total) * 100 : 0}%`,
                } as CSSProperties
              }
            >
              <strong>{fleet.total}</strong>
              <small>mașini</small>
            </div>
            <dl>
              <div>
                <i className="dot rented" />
                Închiriate <strong>{rented}</strong>
              </div>
              <div>
                <i className="dot available" />
                Disponibile <strong>{ready}</strong>
              </div>
              <div>
                <i className="dot service" />
                În service <strong>{service}</strong>
              </div>
            </dl>
          </div>
        </section>
      </div>
      <div className="dashboard-grid dashboard-operations">
        <section className="panel reservations-table">
          <div className="panel-title">
            <h2>Rezervările recente</h2>
            <button
              className="text-action"
              onClick={() => navigate("Rezervări")}
            >
              Vezi toate
            </button>
          </div>
          <div className="table-head">
            <span>Client</span>
            <span>Mașină</span>
            <span>Perioadă</span>
            <span>Total</span>
            <span>Status</span>
          </div>
          {recent.map((b) => (
            <article key={b.id}>
              <div>
                <strong>{b.customer}</strong>
                <BookingOrigin booking={b} users={users} />
              </div>
              <div>
                <strong>{b.name || `${b.make} ${b.model}`}</strong>
                {b.plate && <span className="plate-inline">{b.plate}</span>}
              </div>
              <div>
                <strong>{b.start}</strong>
                <small>până la {b.finish}</small>
              </div>
              <strong>{money(b.amount)}</strong>
              <span className={`status status-${b.status}`}>
                {statuses[b.status]}
              </span>
            </article>
          ))}
          {!recent.length && <p>Nu există rezervări înregistrate.</p>}
        </section>
        <div className="dashboard-side-stack">
          <section className="panel agenda-card">
            <div className="panel-title">
              <h2>Agenda de azi</h2>
              <span className="chart-period">{pickups.length + returns.length} operațiuni</span>
            </div>
            {[...pickups, ...returns].map((b) => {
              const kind = b.status === "confirmed" ? "pickup" : b.finish < today ? "late" : "return";
              return (
                <article key={b.id} className={`agenda-item is-${kind}`}>
                  <span className="agenda-kind">
                    {kind === "pickup" ? "↗" : "↙"}
                  </span>
                  <div>
                    <small>
                      {kind === "pickup" ? "Predare" : kind === "late" ? `Returnare întârziată · ${b.finish}` : "Returnare"}
                    </small>
                    <strong>{b.customer}</strong>
                    <p>
                      {b.name || `${b.make} ${b.model}`}
                      {b.plate && <> · <span className="plate-inline">{b.plate}</span></>}
                    </p>
                  </div>
                </article>
              );
            })}
            {pickups.length + returns.length === 0 && (
              <div className="empty-state">
                <span>✓</span>
                <p>Agenda de azi este liberă.</p>
              </div>
            )}
          </section>
          <section className="panel documents-card">
            <div className="panel-title">
              <h2>Documente aproape de expirare</h2>
              <button className="text-action" onClick={goToDocuments}>
                Vezi toate
              </button>
            </div>
            {upcomingDocs.map(({ c, label, d, days }) => (
              <article key={c.id + label} className="document-item">
                <div>
                  <small>{c.label}</small>
                  <h3>{label}</h3>
                </div>
                <p className={days < 0 ? "warn is-expired" : "warn"}>
                  {days < 0 ? "Expirat" : days === 0 ? "Expiră azi" : `${days} zile`}
                </p>
              </article>
            ))}
            {!upcomingDocs.length && (
              <div className="empty-state">
                <span>✓</span>
                <p>Niciun document nu expiră în următoarele {DEADLINE_WARNING_DAYS} de zile.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
