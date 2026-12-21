import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { day, money, statuses } from "@/shared/api";
import { useResourceMeta } from "@/features/fleet/hooks";
import { loadCalendar, previewReschedule, reschedule, type CalendarData } from "../api";
import { useCompanyFeatures } from "@/features/company/features";

const DAY = 86400000;
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
/** Momente locale („YYYY-MM-DDTHH:MM”) tratate ca UTC: contează doar diferențele. */
const t = (local: string) => Date.parse((local.length === 10 ? local + "T00:00" : local) + ":00Z");
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const dayHead = (d: string) =>
  new Intl.DateTimeFormat("ro-RO", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));

const statusClass: Record<string, string> = {
  confirmed: "cal-confirmed",
  active: "cal-active",
  returned: "cal-done",
  completed: "cal-done",
};

/**
 * Timeline: un rând pe resursă, o coloană pe zi. Rezervările confirmate se pot trage pe altă zi sau
 * pe alt rând (aceeași durată și ore); serverul verifică disponibilitatea și recalculează prețul.
 */
export function CalendarPanel({
  canManage,
  canCreate,
  openBooking,
  createFor,
}: {
  canManage: boolean;
  canCreate: boolean;
  openBooking: (id: number) => void;
  createFor: (resourceId: number) => void;
}) {
  const { locations } = useResourceMeta();
  const companyFeatures = useCompanyFeatures();
  const [start, setStart] = useState(addDays(day(), -2));
  const [span, setSpan] = useState(14);
  const [kind, setKind] = useState("");
  const [locationId, setLocationId] = useState("");
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const drag = useRef<{ id: number; grabDay: number } | null>(null);
  const end = addDays(start, span);
  const days = useMemo(() => Array.from({ length: span }, (_, i) => addDays(start, i)), [start, span]);

  useEffect(() => {
    let live = true;
    setError("");
    loadCalendar(start, end, kind || undefined, locationId || undefined)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(errText(e)));
    return () => {
      live = false;
    };
  }, [start, span, kind, locationId, reload]);

  const from = t(start),
    total = span * DAY;
  const place = (a: string, b: string) => {
    const s = Math.max(t(a), from),
      e = Math.min(t(b), from + total);
    return { left: `${((s - from) / total) * 100}%`, width: `${Math.max(0.4, ((e - s) / total) * 100)}%` };
  };
  const dayIndexAt = (event: DragEvent<HTMLElement>, row: HTMLElement) => {
    const rect = row.getBoundingClientRect();
    return Math.min(span - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * span)));
  };

  async function drop(event: DragEvent<HTMLDivElement>, resourceId: number) {
    event.preventDefault();
    const d = drag.current;
    drag.current = null;
    if (!d || !data) return;
    const booking = data.bookings.find((b) => b.id === d.id);
    if (!booking) return;
    const delta = dayIndexAt(event, event.currentTarget) - d.grabDay;
    if (delta === 0 && resourceId === booking.vehicle) return;
    const body = {
      vehicle: resourceId,
      from: addDays(booking.startAt.slice(0, 10), delta),
      to: addDays(booking.endAt.slice(0, 10), delta),
      pickupTime: booking.startAt.slice(11, 16),
      returnTime: booking.endAt.slice(11, 16),
    };
    const target = data.resources.find((r) => r.id === resourceId)?.label ?? "";
    try {
      const preview = await previewReschedule(booking.id, body);
      const ok = window.confirm(
        `Muți rezervarea #${booking.id} pe ${target}, ${body.from} ${body.pickupTime} → ${body.to} ${body.returnTime}?\n` +
          `Preț nou: ${money(preview.total, preview.currency)}` +
          (booking.amount != null ? ` (înainte ${money(booking.amount, booking.currency)})` : ""),
      );
      if (!ok) return;
      await reschedule(booking.id, body);
      setReload((n) => n + 1);
    } catch (e) {
      setError(errText(e));
    }
  }

  const today = day();
  const todayLeft = today >= start && today < end ? `${((t(today) - from) / total) * 100}%` : null;

  return (
    <section className="panel calendar-panel">
      <div className="booking-filters">
        <div className="actions">
          <button className="secondary" onClick={() => setStart(addDays(start, -Math.max(7, Math.floor(span / 2))))} aria-label="Înapoi">←</button>
          <button className="secondary" onClick={() => setStart(addDays(day(), -2))}>Azi</button>
          <button className="secondary" onClick={() => setStart(addDays(start, Math.max(7, Math.floor(span / 2))))} aria-label="Înainte">→</button>
        </div>
        <label>De la<input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <label>
          Interval
          <select value={span} onChange={(e) => setSpan(Number(e.target.value))}>
            <option value={7}>7 zile</option>
            <option value={14}>14 zile</option>
            <option value={31}>31 de zile</option>
            <option value={62}>62 de zile</option>
          </select>
        </label>
        {companyFeatures.multiKind && (
          <label>
            Tip
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Toate</option>
              {companyFeatures.kindOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        {locations.length > 0 && (
          <label>
            Locație
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">Toate</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="chart-legend">
        <span><i className="cal-swatch cal-confirmed" />Confirmată</span>
        <span><i className="cal-swatch cal-active" />În derulare</span>
        <span><i className="cal-swatch cal-done" />Returnată / finalizată</span>
        <span><i className="cal-swatch cal-block" />Blocaj</span>
        {canManage && <span>Trage o rezervare confirmată ca s-o muți.</span>}
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <div className="calendar-scroll">
          <div className="calendar-grid" style={{ minWidth: `${12 + span * (span > 31 ? 1.6 : 3)}rem` }}>
            <div className="calendar-head">
              <div className="calendar-label" />
              <div className="calendar-days" style={{ gridTemplateColumns: `repeat(${span}, 1fr)` }}>
                {days.map((d) => (
                  <span key={d} className={`${d === today ? "is-today" : ""} ${[0, 6].includes(new Date(d + "T00:00:00Z").getUTCDay()) ? "is-weekend" : ""}`}>
                    {span > 31 ? Number(d.slice(8)) : dayHead(d)}
                  </span>
                ))}
              </div>
            </div>
            {data.resources.map((r) => (
              <div className="calendar-row" key={r.id}>
                <div className="calendar-label" title={r.label}>
                  {canCreate ? (
                    <button type="button" className="link-button" onClick={() => createFor(r.id)} title="Rezervare nouă pentru această resursă">
                      {r.label}
                    </button>
                  ) : (
                    r.label
                  )}
                </div>
                <div
                  className="calendar-track"
                  style={{ backgroundSize: `${100 / span}% 100%` }}
                  onDragOver={(e) => canManage && drag.current && e.preventDefault()}
                  onDrop={(e) => void drop(e, r.id)}
                >
                  {todayLeft && <span className="calendar-today" style={{ left: todayLeft }} />}
                  {data.blocks
                    .filter((b) => b.vehicle === r.id)
                    .map((b) => (
                      <span key={`blk${b.id}`} className="calendar-bar cal-block" style={place(b.from, b.to)} title={`Blocaj ${b.from} → ${b.to}${b.reason ? ` · ${b.reason}` : ""}`}>
                        {b.reason || "Blocaj"}
                      </span>
                    ))}
                  {data.bookings
                    .filter((b) => b.vehicle === r.id)
                    .map((b) => {
                      const movable = canManage && b.status === "confirmed";
                      return (
                        <button
                          type="button"
                          key={b.id}
                          className={`calendar-bar ${statusClass[b.status] ?? "cal-done"}`}
                          style={place(b.startAt, b.endAt)}
                          title={`#${b.id} · ${statuses[b.status] ?? b.status}\n${b.startAt.replace("T", " ")} → ${b.endAt.replace("T", " ")}${b.customer ? `\n${b.customer}` : ""}${b.amount != null ? `\n${money(b.amount, b.currency)}` : ""}`}
                          draggable={movable}
                          onDragStart={(e) => {
                            const track = e.currentTarget.parentElement!;
                            drag.current = { id: b.id, grabDay: dayIndexAt(e, track) };
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => (b.customer != null || b.mine) && openBooking(b.id)}
                        >
                          {b.customer ?? (b.mine ? "Rezervarea mea" : "Ocupat")}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
            {!data.resources.length && <p className="muted-note">Nicio resursă activă pentru filtrele alese.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
