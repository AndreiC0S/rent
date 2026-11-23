import { day, docs, money, type Car, type Page } from "@/shared/api";
import type { VehicleFilterState } from "../types";
import { VehicleFiltersPanel } from "./VehicleFilters";
import { VehicleSpecs } from "./VehicleFields";

export function Plate({ value }: { value: string }) {
  return (
    <span className="plate" aria-label={`Număr de înmatriculare ${value}`}>
      <span className="plate-eu" aria-hidden="true">RO</span>
      <span className="plate-number">{value}</span>
    </span>
  );
}

function nextDeadline(car: Car) {
  const today = Date.parse(day());
  return Object.entries(car.docs)
    .filter((entry): entry is [string, string] => !!entry[1])
    .map(([key, date]) => ({ label: docs[key] ?? key, days: Math.round((Date.parse(date) - today) / 86400000) }))
    .sort((a, b) => a.days - b.days)[0];
}

function specChips(car: Car) {
  const d = car.details ?? {};
  return [
    d.year,
    d.fuel,
    d.transmission,
    d.seats ? `${d.seats} locuri` : null,
    d.power ? `${d.power} CP` : null,
    d.mileage != null && d.mileage !== "" ? `${Number(d.mileage).toLocaleString("ro-RO")} km` : null,
  ].filter((value): value is string | number => value != null && value !== "");
}

export function FleetPanel({
  cars,
  carResult,
  carQuery,
  carPage,
  fleetFilters,
  canWrite,
  onQuery,
  onPage,
  onFilters,
  onEdit,
}: {
  cars: Car[];
  carResult: Page<Car>;
  carQuery: string;
  carPage: number;
  fleetFilters: VehicleFilterState;
  canWrite: boolean;
  onQuery: (value: string) => void;
  onPage: (page: number | ((n: number) => number)) => void;
  onFilters: (value: VehicleFilterState) => void;
  onEdit: (car: Car) => void;
}) {
  return (
    <section className="panel">
      <div className="client-tools">
        <div>
          <h2>Vehicule înregistrate</h2>
          <p>{carResult.total} {carResult.total === 1 ? "vehicul" : "vehicule"} în flotă</p>
        </div>
        <label>
          Caută un vehicul
          <input
            type="search"
            value={carQuery}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Marcă, model sau număr de înmatriculare"
          />
        </label>
      </div>
      <VehicleFiltersPanel
        value={fleetFilters}
        onChange={(value) => onFilters(value)}
      />
      <div className="car-grid">
        {cars.map((c) => {
          const deadline = nextDeadline(c);
          const chips = specChips(c);
          const inService = c.state === "service";
          const needsInspection = c.state === "inspection";
          const statusClass = inService
            ? "status-service"
            : needsInspection
              ? "status-inspection"
              : "status-active";
          const statusLabel = inService
            ? "În service"
            : needsInspection
              ? "Necesită verificare"
              : "Disponibilă";
          return (
            <div
              className={`car-card${inService ? " is-service" : ""}${needsInspection ? " is-inspection" : ""}`}
              key={c.id}
            >
              <div className="car-card-top">
                <Plate value={c.plate} />
                <span className={`status ${statusClass}`}>{statusLabel}</span>
              </div>
              <div className="car-card-title">
                <h3>{c.make} {c.model}</h3>
                {(c.details?.trim || c.details?.body) && (
                  <small>{[c.details?.body, c.details?.trim].filter(Boolean).join(" · ")}</small>
                )}
              </div>
              {chips.length > 0 && (
                <ul className="spec-chips">
                  {chips.map((chip) => <li key={String(chip)}>{chip}</li>)}
                </ul>
              )}
              {deadline && deadline.days <= 30 && (
                <p className={`car-deadline${deadline.days < 0 ? " is-expired" : ""}`}>
                  {deadline.days < 0
                    ? `${deadline.label} expirat de ${-deadline.days} zile`
                    : deadline.days === 0
                      ? `${deadline.label} expiră astăzi`
                      : `${deadline.label} expiră în ${deadline.days} zile`}
                </p>
              )}
              <VehicleSpecs car={c} />
              <div className="car-card-footer">
                <span className="car-price">
                  <strong>{money(c.rate)}</strong>
                  <small>/ zi</small>
                </span>
                {canWrite && (
                  <button className="secondary" onClick={() => onEdit(c)}>
                    Editează
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!cars.length && (
        <div className="empty-state">
          <p>Nu am găsit niciun vehicul.</p>
        </div>
      )}
      <div className="pager">
        <button
          className="secondary"
          disabled={carPage <= 1}
          onClick={() => onPage((n) => n - 1)}
        >
          Înapoi
        </button>
        <span>
          Pagina {carResult.page} din {carResult.pages}
        </span>
        <button
          className="secondary"
          disabled={carPage >= carResult.pages}
          onClick={() => onPage((n) => n + 1)}
        >
          Înainte
        </button>
      </div>
    </section>
  );
}
