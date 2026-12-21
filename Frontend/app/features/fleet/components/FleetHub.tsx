"use client";
import { useEffect, useState } from "react";
import { DEADLINE_WARNING_DAYS, type Booking, type Car, type Page } from "@/shared/api";
import {
  DocumentsPanel,
  type Deadline,
} from "@/features/documents/components/DocumentsPanel";
import type { VehicleFilterState } from "../types";
import { FleetPanel } from "./FleetPanel";
import { LocationsPanel } from "./LocationsPanel";
import { PricingPanel } from "./PricingPanel";
import { VehicleDetail } from "./VehicleDetail";
import { VehicleForm } from "./VehicleForm";

export type FleetView = "vehicule" | "tarife" | "locatii" | "documente";

const views: { id: FleetView; label: string }[] = [
  { id: "vehicule", label: "Resurse" },
  { id: "tarife", label: "Tarife" },
  { id: "locatii", label: "Locații" },
  { id: "documente", label: "Documente" },
];

function readFleetView(): FleetView {
  if (typeof window === "undefined") return "vehicule";
  const value = new URLSearchParams(window.location.search).get("view");
  return value === "documente" || value === "locatii" || value === "tarife" ? value : "vehicule";
}

export function writeFleetView(view: FleetView) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("view", view);
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

export function FleetHub({
  canFleetWrite,
  canViewMaintenance,
  canReserve,
  busy,
  cars,
  allCars,
  carResult,
  carQuery,
  carPage,
  pageSize,
  fleetFilters,
  deadlines,
  bookings,
  editing,
  onQuery,
  onPage,
  onPageSize,
  onFilters,
  onEdit,
  onCloseEditor,
  onSaveVehicle,
  onRefresh,
  onReserve,
  onMarkReady,
}: {
  canFleetWrite: boolean;
  canViewMaintenance: boolean;
  canReserve: boolean;
  busy: boolean;
  cars: Car[];
  allCars: Car[];
  carResult: Page<Car>;
  carQuery: string;
  carPage: number;
  pageSize: number;
  fleetFilters: VehicleFilterState;
  deadlines: Deadline[];
  bookings: Booking[];
  editing: Car | null | undefined;
  onQuery: (value: string) => void;
  onPage: (page: number | ((n: number) => number)) => void;
  onPageSize: (size: number) => void;
  onFilters: (value: VehicleFilterState) => void;
  onEdit: (car: Car | null | undefined) => void;
  onCloseEditor: () => void;
  onSaveVehicle: (body: Record<string, unknown>) => Promise<void>;
  onRefresh: () => void;
  onReserve: (carId: number) => void;
  onMarkReady: (car: Car) => void;
}) {
  const [view, setViewState] = useState<FleetView>(() => readFleetView());
  const [page, setPage] = useState<"list" | "detail">("list");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [returnToDetail, setReturnToDetail] = useState(false);

  const setView = (next: FleetView) => {
    setViewState(next);
    writeFleetView(next);
    onEdit(undefined);
    setPage("list");
  };
  useEffect(() => {
    writeFleetView(view);
  }, []);

  // When the editor closes (save or cancel), go back to the detail page if we were
  // editing an existing vehicle, otherwise stay on the list (new vehicles have no id to show).
  useEffect(() => {
    if (editing === undefined && page !== "list") {
      setPage(returnToDetail ? "detail" : "list");
    }
  }, [editing]);

  function openDetail(car: Car) {
    setSelectedId(car.id);
    setPage("detail");
  }

  function openEditor(car: Car | null) {
    setReturnToDetail(car != null);
    if (car) setSelectedId(car.id);
    onEdit(car);
  }

  const selected = allCars.find((c) => c.id === selectedId) ?? cars.find((c) => c.id === selectedId);

  return (
    <>
      <div className="module-toolbar fleet-toolbar">
        <nav className="booking-tabs fleet-tabs" aria-label="Secțiuni resurse">
          {views.map((item) => (
            <button
              key={item.id}
              className={view === item.id ? "active" : ""}
              onClick={() => setView(item.id)}
            >
              {item.label}
              {item.id === "documente" &&
                deadlines.some((d) => d.days <= DEADLINE_WARNING_DAYS) && (
                  <b>{deadlines.filter((d) => d.days <= DEADLINE_WARNING_DAYS).length}</b>
                )}
            </button>
          ))}
        </nav>
      </div>
      {view === "vehicule" &&
        (editing !== undefined ? (
          <VehicleForm
            car={editing || undefined}
            close={onCloseEditor}
            save={onSaveVehicle}
          />
        ) : page === "detail" && selected ? (
          <VehicleDetail
            car={selected}
            bookings={bookings}
            canWrite={canFleetWrite}
            canReserve={canReserve}
            canViewMaintenance={canViewMaintenance}
            busy={busy}
            onBack={() => setPage("list")}
            onEdit={(car) => openEditor(car)}
            onReserve={() => onReserve(selected.id)}
            onMarkReady={() => onMarkReady(selected)}
          />
        ) : (
          <FleetPanel
            cars={cars}
            carResult={carResult}
            carQuery={carQuery}
            carPage={carPage}
            pageSize={pageSize}
            fleetFilters={fleetFilters}
            canWrite={canFleetWrite}
            busy={busy}
            bookings={bookings}
            onQuery={onQuery}
            onPage={onPage}
            onPageSize={onPageSize}
            onFilters={onFilters}
            onOpen={openDetail}
            onEdit={(car) => openEditor(car)}
            onRefresh={onRefresh}
            onAdd={() => openEditor(null)}
            onMarkReady={onMarkReady}
          />
        ))}
      {view === "tarife" && <PricingPanel canWrite={canFleetWrite} resources={allCars} />}
      {view === "locatii" && <LocationsPanel canWrite={canFleetWrite} />}
      {view === "documente" && <DocumentsPanel deadlines={deadlines} />}
    </>
  );
}
