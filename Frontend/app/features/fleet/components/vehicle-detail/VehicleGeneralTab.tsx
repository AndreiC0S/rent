import { day, docs, money, DEADLINE_WARNING_DAYS, type Car } from "@/shared/api";
import type { MaintenanceRecord } from "@/features/maintenance/types";
import { VehicleBlocksBox } from "./VehicleBlocksBox";

function docEntries(car: Car) {
  const today = Date.parse(day());
  return Object.entries(docs)
    .map(([key, label]) => {
      const value = car.docs[key];
      const days = value ? Math.round((Date.parse(value) - today) / 86400000) : null;
      return { key, label, value, days };
    })
    .sort((a, b) => (a.value || "9999").localeCompare(b.value || "9999"));
}

export function VehicleGeneralTab({
  car,
  statusClass,
  statusLabel,
  statusPeriod,
  nextBooking,
  canWrite,
  canReserve,
  busy,
  maintenance,
  onReserve,
  onMarkReady,
}: {
  car: Car;
  statusClass: string;
  statusLabel: string;
  statusPeriod?: string;
  nextBooking?: string;
  canWrite: boolean;
  canReserve: boolean;
  busy: boolean;
  maintenance: MaintenanceRecord[];
  onReserve: () => void;
  onMarkReady: () => void;
}) {
  const doc5 = docEntries(car);
  const upcomingDocs = doc5.filter((d) => d.days != null && d.days <= DEADLINE_WARNING_DAYS).slice(0, 3);
  const lastService = [...maintenance]
    .filter((m) => m.kind === "service")
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0];

  return (
    <div className="vehicle-detail-general">
      <div className="vehicle-detail-main">
        <div className="vehicle-detail-box">
          <h3>Informații generale</h3>
          <dl className="vehicle-specs">
            <div><dt>Marcă</dt><dd>{car.make}</dd></div>
            <div><dt>Model</dt><dd>{car.model}</dd></div>
            {car.details?.trim ? <div><dt>Versiune</dt><dd>{car.details.trim}</dd></div> : null}
            <div><dt>Înmatriculare</dt><dd>{car.plate}</dd></div>
            {car.details?.vin ? <div><dt>VIN</dt><dd>{car.details.vin}</dd></div> : null}
            {car.details?.year ? <div><dt>An fabricație</dt><dd>{car.details.year}</dd></div> : null}
            {car.details?.body ? <div><dt>Caroserie</dt><dd>{car.details.body}</dd></div> : null}
            {car.details?.color ? <div><dt>Culoare</dt><dd>{car.details.color}</dd></div> : null}
          </dl>
        </div>
        <div className="vehicle-detail-box">
          <h3>Specificații tehnice</h3>
          <dl className="vehicle-specs">
            {car.details?.displacement ? <div><dt>Motorizare</dt><dd>{car.details.displacement} cm³</dd></div> : null}
            {car.details?.fuel ? <div><dt>Combustibil</dt><dd>{car.details.fuel}</dd></div> : null}
            {car.details?.transmission ? <div><dt>Transmisie</dt><dd>{car.details.transmission}</dd></div> : null}
            {car.details?.power ? <div><dt>Putere</dt><dd>{car.details.power} CP</dd></div> : null}
            {car.details?.drive ? <div><dt>Tracțiune</dt><dd>{car.details.drive}</dd></div> : null}
            {car.details?.mileage != null && car.details?.mileage !== "" ? (
              <div><dt>Kilometraj</dt><dd>{Number(car.details.mileage).toLocaleString("ro-RO")} km</dd></div>
            ) : null}
            {car.details?.seats ? <div><dt>Număr locuri</dt><dd>{car.details.seats}</dd></div> : null}
          </dl>
        </div>
        <div className="vehicle-detail-box">
          <h3>Exploatare și dotări</h3>
          {car.details?.equipment ? (
            <ul className="spec-chips">
              {String(car.details.equipment).split(",").map((item) => item.trim()).filter(Boolean).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="muted-note">Nicio dotare înregistrată.</p>
          )}
        </div>
      </div>
      <div className="vehicle-detail-side">
        <div className="vehicle-detail-box">
          <h3>Stare &amp; Disponibilitate</h3>
          <p>
            <span className={`status ${statusClass}`}>{statusLabel}</span>
          </p>
          {statusPeriod && (
            <p className="vehicle-status-line">
              {statusLabel === "Închiriat" ? "Închiriat în perioada" : "Rezervat în perioada"}{" "}
              <strong>{statusPeriod}</strong>
            </p>
          )}
          {nextBooking && (
            <p className="vehicle-status-line">
              Următoarea rezervare: <strong>{nextBooking}</strong>
            </p>
          )}
          <p className="vehicle-detail-rate"><strong>{money(car.rate)}</strong><small>/ zi</small></p>
          {(car.state === "service" || car.state === "inspection") && canWrite && (
            <button onClick={onMarkReady} disabled={busy}>
              Marchează verificat
            </button>
          )}
          {car.state !== "service" && canReserve && (
            <button onClick={onReserve}>Rezervă vehicul</button>
          )}
        </div>
        <VehicleBlocksBox vehicleId={car.id} canWrite={canWrite} />
        <div className="vehicle-detail-box">
          <h3>Expirări documente</h3>
          {upcomingDocs.length ? (
            <ul className="vehicle-detail-doc-list">
              {upcomingDocs.map((d) => (
                <li key={d.key}>
                  <i className={`dot ${d.days! < 0 ? "danger" : d.days! <= 7 ? "service" : "available"}`} />
                  <span>{d.label}</span>
                  <small>{d.value}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Niciun document nu expiră curând.</p>
          )}
        </div>
        <div className="vehicle-detail-box">
          <h3>Informații operaționale</h3>
          <dl className="vehicle-specs">
            {lastService ? (
              <div><dt>Ultima revizie</dt><dd>{new Date(lastService.performedAt).toLocaleDateString("ro-RO")}</dd></div>
            ) : null}
            {car.docs.revizie ? <div><dt>Următoarea revizie</dt><dd>{car.docs.revizie}</dd></div> : null}
          </dl>
          {!lastService && !car.docs.revizie && <p className="muted-note">Nicio informație operațională înregistrată.</p>}
        </div>
      </div>
    </div>
  );
}
