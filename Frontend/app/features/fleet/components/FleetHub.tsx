"use client";
import { useEffect, useState } from "react";
import type { Car, Page } from "@/shared/api";
import {
  DocumentsPanel,
  type Deadline,
} from "@/features/documents/components/DocumentsPanel";
import type { VehicleFilterState } from "../types";
import { FleetPanel } from "./FleetPanel";
import { VehicleForm } from "./VehicleForm";

export type FleetView = "vehicule" | "documente";

const views: { id: FleetView; label: string }[] = [
  { id: "vehicule", label: "Vehicule" },
  { id: "documente", label: "Expirări" },
];

function readFleetView(): FleetView {
  if (typeof window === "undefined") return "vehicule";
  const value = new URLSearchParams(window.location.search).get("view");
  return value === "documente" ? "documente" : "vehicule";
}

function writeFleetView(view: FleetView) {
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
  cars,
  carResult,
  carQuery,
  carPage,
  fleetFilters,
  deadlines,
  editing,
  onQuery,
  onPage,
  onFilters,
  onEdit,
  onCloseEditor,
  onSaveVehicle,
}: {
  canFleetWrite: boolean;
  cars: Car[];
  carResult: Page<Car>;
  carQuery: string;
  carPage: number;
  fleetFilters: VehicleFilterState;
  deadlines: Deadline[];
  editing: Car | null | undefined;
  onQuery: (value: string) => void;
  onPage: (page: number | ((n: number) => number)) => void;
  onFilters: (value: VehicleFilterState) => void;
  onEdit: (car: Car | null | undefined) => void;
  onCloseEditor: () => void;
  onSaveVehicle: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [view, setViewState] = useState<FleetView>(() => readFleetView());
  const setView = (next: FleetView) => {
    setViewState(next);
    writeFleetView(next);
    onEdit(undefined);
  };
  useEffect(() => {
    writeFleetView(view);
  }, []);

  return (
    <>
      <div className="module-toolbar fleet-toolbar">
        <nav className="booking-tabs fleet-tabs" aria-label="Secțiuni flotă">
          {views.map((item) => (
            <button
              key={item.id}
              className={view === item.id ? "active" : ""}
              onClick={() => setView(item.id)}
            >
              {item.label}
              {item.id === "documente" &&
                deadlines.some((d) => d.days <= 30) && (
                  <b>{deadlines.filter((d) => d.days <= 30).length}</b>
                )}
            </button>
          ))}
        </nav>
        {view === "vehicule" && editing === undefined && canFleetWrite && (
          <button onClick={() => onEdit(null)}>+ Adaugă vehicul</button>
        )}
      </div>
      {view === "vehicule" &&
        (editing !== undefined ? (
          <VehicleForm
            car={editing || undefined}
            close={onCloseEditor}
            save={onSaveVehicle}
          />
        ) : (
          <FleetPanel
            cars={cars}
            carResult={carResult}
            carQuery={carQuery}
            carPage={carPage}
            fleetFilters={fleetFilters}
            canWrite={canFleetWrite}
            onQuery={onQuery}
            onPage={onPage}
            onFilters={onFilters}
            onEdit={(car) => onEdit(car)}
          />
        ))}
      {view === "documente" && <DocumentsPanel deadlines={deadlines} />}
    </>
  );
}
