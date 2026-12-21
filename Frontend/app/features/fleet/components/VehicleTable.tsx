import { useMemo, useState } from "react";
import { kindLabels, rateText, unitLabels, type Booking, type Car } from "@/shared/api";
import { vehicleImageUrl } from "../api";
import { Plate } from "./Plate";
import { vehicleStatus } from "../status";

type SortKey = "plate" | "vehicle" | "location" | "category" | "usage" | "rate" | "state";

const columns: { key: SortKey; label: string }[] = [
  { key: "plate", label: "Identificare" },
  { key: "vehicle", label: "Resursă" },
  { key: "location", label: "Locație" },
  { key: "category", label: "Categorie" },
  { key: "usage", label: "Utilizare" },
  { key: "rate", label: "Tarif" },
  { key: "state", label: "Stare" },
];

/** Categoria afișată: caroseria la vehicule, camerele la apartamente, categoria la utilaje. */
function category(car: Car): string {
  if (car.kind === "vehicle") return String(car.details?.body ?? "");
  if (car.kind === "apartment") {
    const rooms = car.attributes?.rooms;
    return rooms != null ? `${rooms} ${Number(rooms) === 1 ? "cameră" : "camere"}` : "";
  }
  return String(car.attributes?.category ?? "");
}

/** Contorul relevant: km la vehicule, ore la utilaje, oaspeți maximi la apartamente. */
function usage(car: Car): { value: number | null; text: string } {
  const n = (v: unknown) => (v != null && v !== "" ? Number(v) : null);
  if (car.kind === "vehicle") {
    const v = n(car.details?.mileage);
    return { value: v, text: v != null ? `${v.toLocaleString("ro-RO")} km` : "" };
  }
  if (car.kind === "equipment") {
    const v = n(car.attributes?.hoursMeter);
    return { value: v, text: v != null ? `${v.toLocaleString("ro-RO")} h` : "" };
  }
  const v = n(car.attributes?.maxGuests);
  return { value: v, text: v != null ? `max. ${v} pers.` : "" };
}

function sortValue(car: Car, key: SortKey): string | number {
  switch (key) {
    case "plate": return car.plate || car.kind;
    case "vehicle": return car.name;
    case "location": return car.locationName ?? "";
    case "category": return category(car);
    case "usage": return usage(car).value ?? 0;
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
          const use = usage(c);
          return (
            <div className="vehicle-row" key={c.id}>
              <span onClick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  aria-label={`Selectează ${c.label}`}
                  checked={checkedIds.has(c.id)}
                  onChange={() => onToggleChecked(c.id)}
                />
              </span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>
                {c.plate ? <Plate value={c.plate} /> : <span className={`kind-badge kind-${c.kind}`}>{kindLabels[c.kind]}</span>}
              </span>
              <span className="vehicle-row-name vehicle-row-click" onClick={() => onOpen(c)}>
                {c.images[0] ? (
                  <img src={vehicleImageUrl(c.images[0])} alt="" />
                ) : (
                  <span className="vehicle-row-thumb-empty" aria-hidden="true" />
                )}
                <span>
                  <strong>{c.name}</strong>
                  {c.kind === "vehicle" && c.details?.trim ? (
                    <small>{c.details.trim}</small>
                  ) : c.kind === "apartment" && c.attributes?.address ? (
                    <small>{String(c.attributes.address)}</small>
                  ) : c.kind === "equipment" && (c.make || c.model) ? (
                    <small>{[c.make, c.model].filter(Boolean).join(" ")}</small>
                  ) : null}
                  {!c.active && <small>Inactivă</small>}
                </span>
              </span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{c.locationName || "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{category(c) || "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{use.text || "—"}</span>
              <span className="vehicle-row-click" onClick={() => onOpen(c)}>{rateText(c.rate, c.currency, c.rateUnit, unitLabels)}</span>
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
