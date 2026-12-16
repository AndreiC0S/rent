import { useMemo, useState } from "react";
import { money, type Booking, type Car } from "@/shared/api";
import { vehicleImageUrl } from "../api";
import { Plate } from "./Plate";
import { vehicleStatus } from "../status";

type SortKey = "plate" | "vehicle" | "body" | "year" | "mileage" | "rate" | "state";

const columns: { key: SortKey; label: string }[] = [
  { key: "plate", label: "Înmatriculare" },
  { key: "vehicle", label: "Vehicul" },
  { key: "body", label: "Caroserie" },
  { key: "year", label: "An" },
  { key: "mileage", label: "Kilometraj" },
  { key: "rate", label: "Tarif / zi" },
  { key: "state", label: "Stare" },
];

function sortValue(car: Car, key: SortKey): string | number {
  switch (key) {
    case "plate": return car.plate;
    case "vehicle": return `${car.make} ${car.model}`;
    case "body": return String(car.details?.body ?? "");
    case "year": return Number(car.details?.year ?? 0);
    case "mileage": return Number(car.details?.mileage ?? 0);
    case "rate": return car.rate;
    case "state": return car.state;
  }
}

export function VehicleTable({
  cars,
  bookings,
  canWrite,
  busy,
  checkedIds,
  onToggleChecked,
  onToggleAll,
  onOpen,
  onEdit,
  onMarkReady,
}: {
  cars: Car[];
  bookings: Booking[];
  canWrite: boolean;
  busy: boolean;
  checkedIds: Set<number>;
  onToggleChecked: (id: number) => void;
  onToggleAll: () => void;
  onOpen: (car: Car) => void;
  onEdit: (car: Car) => void;
  onMarkReady: (car: Car) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("vehicle");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sorted = useMemo(() => {
    const copy = [...cars];
    copy.sort((a, b) => {
      const av = sortValue(a, sortKey), bv = sortValue(b, sortKey);
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), "ro");
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [cars, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const allChecked = cars.length > 0 && cars.every((c) => checkedIds.has(c.id));

  return (
    <>
      <div className="vehicle-table-head">
        <span>
          <input type="checkbox" aria-label="Selectează tot" checked={allChecked} onChange={onToggleAll} />
        </span>
        {columns.map((col) => (
          <button
            type="button"
            key={col.key}
            className={`table-sort-btn${sortKey === col.key ? " active" : ""}`}
            onClick={() => toggleSort(col.key)}
          >
            {col.label}
            {sortKey === col.key && <i aria-hidden="true">{sortDir === "asc" ? "▲" : "▼"}</i>}
          </button>
        ))}
        {canWrite && <span>Acțiuni</span>}
      </div>
      <div className="vehicle-table-body">
        {sorted.map((c) => {
          const status = vehicleStatus(c, bookings);
          const mileage = c.details?.mileage;
          return (
            <div className="vehicle-row" key={c.id}>
              <span onClick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  aria-label={`Selectează ${c.plate}`}
                  checked={checkedIds.has(c.id)}
                  onChange={() => onToggleChecked(c.id)}
                />
              </span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}><Plate value={c.plate} /></span>
              <span className="vehicle-row-name vehicle-row-click" onClick={() => onOpen(c)}>
                {c.images[0] ? (
                  <img src={vehicleImageUrl(c.images[0])} alt="" />
                ) : (
                  <span className="vehicle-row-thumb-empty" aria-hidden="true" />
                )}
                <span>
                  <strong>{c.make} {c.model}</strong>
                  {c.details?.trim && <small>{c.details.trim}</small>}
                </span>
              </span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{c.details?.body || "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{c.details?.year || "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{mileage != null && mileage !== "" ? `${Number(mileage).toLocaleString("ro-RO")} km` : "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{money(c.rate)}</span>
              <span className="vehicle-row-click vehicle-status-cell" onClick={() => onOpen(c)}>
                <span className={`status ${status.className}`}>{status.label}</span>
                {status.period && <small>{status.period}</small>}
                {status.next && <small title="Următoarea rezervare">Urm.: {status.next}</small>}
              </span>
              {canWrite && (
                <span onClick={(e) => e.stopPropagation()}>
                  <details className="row-menu">
                    <summary aria-label="Acțiuni">⋯</summary>
                    <div className="row-menu-items">
                      <button type="button" onClick={() => onOpen(c)}>Vizualizează</button>
                      <button type="button" onClick={() => onEdit(c)}>Editează</button>
                      {(c.state === "service" || c.state === "inspection") && (
                        <button type="button" disabled={busy} onClick={() => onMarkReady(c)}>
                          Marchează verificat
                        </button>
                      )}
                    </div>
                  </details>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
