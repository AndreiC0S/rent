import type { Car } from "@/shared/api";
import { Plate } from "../Plate";
import { vehicleImageUrl } from "../../api";

export function VehicleDetailHeader({
  car,
  statusClass,
  statusLabel,
  statusPeriod,
  canWrite,
  onBack,
  onEdit,
}: {
  car: Car;
  statusClass: string;
  statusLabel: string;
  statusPeriod?: string;
  canWrite: boolean;
  onBack: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="vehicle-detail-header">
      <button type="button" className="secondary vehicle-detail-back" onClick={onBack} aria-label="Înapoi la listă">
        ← Înapoi
      </button>
      {car.images[0] ? (
        <img src={vehicleImageUrl(car.images[0])} alt={`${car.make} ${car.model}`} />
      ) : (
        <span className="vehicle-detail-photo-empty" aria-hidden="true" />
      )}
      <div className="vehicle-detail-title">
        <h2>{car.make} {car.model} <Plate value={car.plate} /></h2>
        {(car.details?.trim || car.details?.body || car.details?.year) && (
          <p>{[car.details?.trim, car.details?.body, car.details?.year].filter(Boolean).join(" · ")}</p>
        )}
      </div>
      <span className="vehicle-detail-status">
        <span className={`status ${statusClass}`}>{statusLabel}</span>
        {statusPeriod && <small>{statusPeriod}</small>}
      </span>
      {canWrite && (
        <button className="secondary" onClick={onEdit}>
          Editează
        </button>
      )}
    </div>
  );
}
