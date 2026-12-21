import { useState } from "react";
import { kindLabels, kindPlural, type Booking, type Car, type Page } from "@/shared/api";
import type { VehicleFilterState } from "../types";
import { FleetToolbar } from "./FleetToolbar";
import { VehicleTable } from "./VehicleTable";
import { useCompanyFeatures } from "@/features/company/features";

const PAGE_SIZE_OPTIONS = [10, 15, 30];

export function FleetPanel({
  cars,
  carResult,
  carQuery,
  carPage,
  pageSize,
  fleetFilters,
  canWrite,
  busy,
  bookings,
  onQuery,
  onPage,
  onPageSize,
  onFilters,
  onOpen,
  onEdit,
  onRefresh,
  onAdd,
  onMarkReady,
}: {
  cars: Car[];
  carResult: Page<Car>;
  carQuery: string;
  carPage: number;
  pageSize: number;
  fleetFilters: VehicleFilterState;
  canWrite: boolean;
  busy: boolean;
  bookings: Booking[];
  onQuery: (value: string) => void;
  onPage: (page: number | ((n: number) => number)) => void;
  onPageSize: (size: number) => void;
  onFilters: (value: VehicleFilterState) => void;
  onOpen: (car: Car) => void;
  onEdit: (car: Car) => void;
  onRefresh: () => void;
  onAdd?: () => void;
  onMarkReady: (car: Car) => void;
}) {
  const companyFeatures = useCompanyFeatures();
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());

  function toggleChecked(id: number) {
    setCheckedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setCheckedIds((current) =>
      cars.every((c) => current.has(c.id)) ? new Set() : new Set(cars.map((c) => c.id)),
    );
  }

  return (
    <section className="panel fleet-table-pane">
      <div className="client-tools">
        <div>
          <h2>{fleetFilters.kind ? kindPlural[fleetFilters.kind] : companyFeatures.multiKind ? "Resurse" : kindPlural[companyFeatures.enabledKinds[0]]}</h2>
          <p>
            {carResult.total} {carResult.total === 1 ? "resursă" : "resurse"}
            {checkedIds.size > 0 ? ` · ${checkedIds.size} selectate` : ""}
          </p>
        </div>
        {onAdd && canWrite && (
          <button onClick={onAdd}>
            + Adaugă {fleetFilters.kind ? kindLabels[fleetFilters.kind].toLowerCase() : companyFeatures.multiKind ? "resursă" : kindLabels[companyFeatures.enabledKinds[0]].toLowerCase()}
          </button>
        )}
      </div>
      {companyFeatures.multiKind && <nav className="booking-tabs" aria-label="Tip resursă">
        {[["", "Toate"], ...companyFeatures.kindOptions].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={fleetFilters.kind === value ? "active" : ""}
            onClick={() => onFilters({ ...fleetFilters, kind: value, body: "", fuel: "", transmission: "", drive: "" })}
          >
            {label}
          </button>
        ))}
      </nav>}
      <FleetToolbar
        carQuery={carQuery}
        fleetFilters={fleetFilters}
        onQuery={onQuery}
        onFilters={onFilters}
        onRefresh={onRefresh}
      />
      <VehicleTable
        cars={cars}
        bookings={bookings}
        canWrite={canWrite}
        busy={busy}
        checkedIds={checkedIds}
        onToggleChecked={toggleChecked}
        onToggleAll={toggleAll}
        onOpen={onOpen}
        onEdit={onEdit}
        onMarkReady={onMarkReady}
      />
      {!cars.length && (
        <div className="empty-state">
          <p>Nu am găsit nicio resursă.</p>
        </div>
      )}
      <div className="pager">
        <label className="page-size-select">
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>{size} / pagina</option>
            ))}
          </select>
        </label>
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
