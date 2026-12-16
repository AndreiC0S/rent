import { money, statuses, type Booking, type Car } from "@/shared/api";

export function VehicleBookingsTab({ car, bookings }: { car: Car; bookings: Booking[] }) {
  const vehicleBookings = bookings
    .filter((b) => b.vehicle === car.id)
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="vehicle-detail-bookings">
      {vehicleBookings.map((b) => (
        <article key={b.id}>
          <div>
            <h3>{b.customer}</h3>
            <small>{b.start} — {b.finish}</small>
          </div>
          <div>
            <strong>{money(b.amount)}</strong>
            <span className={`status status-${b.status}`}>{statuses[b.status]}</span>
          </div>
        </article>
      ))}
      {!vehicleBookings.length && <p>Nicio rezervare pentru acest vehicul.</p>}
    </div>
  );
}
