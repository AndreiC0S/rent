import { day, kindStateLabels, type Booking, type Car } from "@/shared/api";

export type VehicleStatus = {
  className: string;
  label: string;
  /** Perioada rezervării/închirierii curente, de ex. „12–18 dec.”. */
  period?: string;
  /** Următoarea rezervare confirmată, dacă există una viitoare. */
  next?: string;
};

const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(iso + "T00:00:00Z"),
  );

/** „12–18 dec.” în aceeași lună, altfel „28 dec. – 3 ian.”. */
export function formatPeriod(start: string, finish: string) {
  if (start === finish) return dayMonth(start);
  const [sy, sm] = start.split("-");
  const [fy, fm] = finish.split("-");
  if (sy === fy && sm === fm)
    return `${Number(start.slice(8, 10))}–${dayMonth(finish)}`;
  return `${dayMonth(start)} – ${dayMonth(finish)}`;
}

/** Starea afișată a unui vehicul, calculată din starea tehnică și din rezervările lui. */
export function vehicleStatus(car: Car, bookings: Booking[], today = day()): VehicleStatus {
  const own = bookings.filter((b) => b.vehicle === car.id);
  const active = own.find((b) => b.status === "active");
  // Confirmată și deja începută (sau începe azi), dar vehiculul nu a fost încă predat.
  const reservedNow = own
    .filter((b) => b.status === "confirmed" && b.start <= today && today <= b.finish)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const upcoming = own
    .filter((b) => b.status === "confirmed" && b.start > today && b !== reservedNow)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const next = upcoming ? formatPeriod(upcoming.start, upcoming.finish) : undefined;

  const labels = kindStateLabels[car.kind] ?? kindStateLabels.vehicle;
  if (car.state === "service")
    return { className: "status-service", label: labels.service, next };
  if (car.state === "inspection")
    return { className: "status-inspection", label: labels.inspection, next };
  if (!car.active) return { className: "status-service", label: "Inactivă", next };
  if (active)
    return {
      className: "status-rented",
      label: car.kind === "apartment" ? "Ocupat" : "Închiriat",
      period: formatPeriod(active.start, active.finish),
      next,
    };
  if (reservedNow)
    return {
      className: "status-confirmed",
      label: "Rezervat",
      period: formatPeriod(reservedNow.start, reservedNow.finish),
      next,
    };
  return { className: "status-active", label: "Disponibil", next };
}
