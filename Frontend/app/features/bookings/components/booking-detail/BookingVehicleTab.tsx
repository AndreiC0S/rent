import { money, type Booking, type Car } from "@/shared/api";
import { Plate } from "@/features/fleet/components/Plate";
import { vehicleImageUrl } from "@/features/fleet/api";

export function BookingVehicleTab({ booking, car }: { booking: Booking; car: Car | undefined }) {
  return (
    <div className="vehicle-detail-general booking-detail-vehicle">
      <div className="vehicle-detail-header">
        {car?.images[0] ? (
          <img src={vehicleImageUrl(car.images[0])} alt={`${booking.make} ${booking.model}`} />
        ) : (
          <span className="vehicle-detail-photo-empty" aria-hidden="true" />
        )}
        <div className="vehicle-detail-title">
          <h2>{booking.make} {booking.model} <Plate value={booking.plate} /></h2>
          {car?.details && (car.details.trim || car.details.body || car.details.year) && (
            <p>{[car.details.trim, car.details.body, car.details.year].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      </div>
      {car ? (
        <ul className="spec-chips">
          {car.details?.fuel && <li>{car.details.fuel}</li>}
          {car.details?.transmission && <li>{car.details.transmission}</li>}
          {car.details?.drive && <li>{car.details.drive}</li>}
          {car.details?.seats != null && <li>{car.details.seats} locuri</li>}
          {car.details?.doors != null && <li>{car.details.doors} uși</li>}
          <li>{money(car.rate)}/zi</li>
        </ul>
      ) : (
        <p>Detaliile complete ale vehiculului nu mai sunt disponibile.</p>
      )}
    </div>
  );
}
