import { statuses, type Booking, type Car, type DamagePoint } from "@/shared/api";
import { CarDamageDiagram } from "@/shared/ui/CarDamageDiagram";

type HistoryPoint = DamagePoint & { bookingId: number; stage: "pickup" | "return" };

export function VehicleHistoryTab({ car, bookings }: { car: Car; bookings: Booking[] }) {
  const vehicleBookings = bookings
    .filter((b) => b.vehicle === car.id)
    .sort((a, b) => b.start.localeCompare(a.start) || b.id - a.id);

  const allPoints: HistoryPoint[] = vehicleBookings.flatMap((b) => [
    ...(b.pickupDamagePoints || []).map((p) => ({ ...p, bookingId: b.id, stage: "pickup" as const })),
    ...(b.returnDamagePoints || []).map((p) => ({ ...p, bookingId: b.id, stage: "return" as const })),
  ]);

  return (
    <div className="vehicle-detail-history">
      <h3>Daune înregistrate</h3>
      {allPoints.length ? (
        <>
          <CarDamageDiagram points={allPoints} />
          <ul className="damage-point-list">
            {allPoints.map((p, i) => (
              <li key={i}>
                <strong>{p.code}</strong> — contract #{p.bookingId} · {p.stage === "pickup" ? "la predare" : "la returnare"}
                {p.note ? ` · ${p.note}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Nicio daună înregistrată pentru acest vehicul.</p>
      )}

      <h3>Istoric contracte</h3>
      {vehicleBookings.map((b) => (
        <article key={b.id}>
          <div>
            <h3>#{b.id} · {b.customer}</h3>
            <small>{b.start} — {b.finish}</small>
          </div>
          <div>
            <span className={`status status-${b.status}`}>{statuses[b.status] || b.status}</span>
            <p>
              {b.pickupKm != null ? `${b.pickupKm} km la predare` : "Fără predare înregistrată"}
              {b.pickupDamagePoints?.length ? ` · ${b.pickupDamagePoints.length} daune la predare` : ""}
              {b.returnDamagePoints?.length ? ` · ${b.returnDamagePoints.length} daune la returnare` : ""}
            </p>
          </div>
        </article>
      ))}
      {!vehicleBookings.length && <p>Niciun contract înregistrat pentru acest vehicul.</p>}
    </div>
  );
}
