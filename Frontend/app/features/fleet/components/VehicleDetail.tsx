"use client";
import { useEffect, useState } from "react";
import { vehicleStatus } from "../status";
import type { Booking, Car } from "@/shared/api";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import { listDamageReports, listMaintenanceRecords } from "@/features/maintenance/api";
import type { DamageReport, MaintenanceRecord } from "@/features/maintenance/types";
import { VehicleDetailHeader } from "./vehicle-detail/VehicleDetailHeader";
import { VehicleGeneralTab } from "./vehicle-detail/VehicleGeneralTab";
import { VehicleDocumentsTab } from "./vehicle-detail/VehicleDocumentsTab";
import { VehicleMaintenanceTab } from "./vehicle-detail/VehicleMaintenanceTab";
import { VehicleCostsTab } from "./vehicle-detail/VehicleCostsTab";
import { VehicleBookingsTab } from "./vehicle-detail/VehicleBookingsTab";
import { VehicleHistoryTab } from "./vehicle-detail/VehicleHistoryTab";

type DetailTab = "general" | "documente" | "intretinere" | "rezervari" | "costuri" | "istoric";

const tabs: { id: DetailTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "documente", label: "Documente" },
  { id: "intretinere", label: "Întreținere" },
  { id: "rezervari", label: "Rezervări" },
  { id: "costuri", label: "Costuri" },
  { id: "istoric", label: "Istoric" },
];

export function VehicleDetail({
  car,
  bookings,
  canWrite,
  canReserve,
  canViewMaintenance,
  busy,
  onBack,
  onEdit,
  onReserve,
  onMarkReady,
}: {
  car: Car;
  bookings: Booking[];
  canWrite: boolean;
  canReserve: boolean;
  /** `maintenance.view`: fără ea nu cerem service/daune și ascundem tab-urile care le folosesc. */
  canViewMaintenance: boolean;
  busy: boolean;
  onBack: () => void;
  onEdit: (car: Car) => void;
  onReserve: () => void;
  onMarkReady: () => void;
}) {
  const [tab, setTab] = useState<DetailTab>("general");
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [damage, setDamage] = useState<DamageReport[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setTab("general");
    setLoaded(false);
    setMaintenance([]);
    setDamage([]);
    if (!canViewMaintenance) {
      setLoaded(true);
      return;
    }
    let live = true;
    Promise.all([listMaintenanceRecords(car.id), listDamageReports(car.id)])
      .then(([m, d]) => {
        if (!live) return;
        setMaintenance(m);
        setDamage(d);
      })
      .catch(() => {
        // Lipsa datelor de service nu trebuie să blocheze restul paginii.
      })
      .finally(() => {
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [car.id, canViewMaintenance]);
  const visibleTabs = canViewMaintenance
    ? tabs
    : tabs.filter((t) => t.id !== "intretinere" && t.id !== "costuri");

  const status = vehicleStatus(car, bookings);
  const statusClass = status.className;
  const statusLabel = status.label;

  return (
    <section className="panel vehicle-detail-panel">
      <VehicleDetailHeader
        car={car}
        statusClass={statusClass}
        statusLabel={statusLabel}
        statusPeriod={status.period}
        canWrite={canWrite}
        onBack={onBack}
        onEdit={() => onEdit(car)}
      />
      <nav className="booking-tabs vehicle-detail-tabs" aria-label="Secțiuni vehicul">
        {visibleTabs.map((t) => (
          <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      {tab === "general" && (
        <VehicleGeneralTab
          car={car}
          statusClass={statusClass}
          statusLabel={statusLabel}
          statusPeriod={status.period}
          nextBooking={status.next}
          canReserve={canReserve}
          canWrite={canWrite}
          busy={busy}
          maintenance={maintenance}
          onReserve={onReserve}
          onMarkReady={onMarkReady}
        />
      )}
      {tab === "documente" && <VehicleDocumentsTab car={car} />}
      {tab === "intretinere" && canViewMaintenance && <VehicleMaintenanceTab maintenance={maintenance} damage={damage} loaded={loaded} />}
      {tab === "rezervari" && <VehicleBookingsTab car={car} bookings={bookings} />}
      {tab === "costuri" && canViewMaintenance && <VehicleCostsTab maintenance={maintenance} damage={damage} loaded={loaded} />}
      {tab === "istoric" && (
        <>
          <VehicleHistoryTab car={car} bookings={bookings} />
          <AuditLogPanel entityType="car" entityId={car.id} title="Modificări vehicul" subtitle="Modificări înregistrate pentru acest vehicul." />
        </>
      )}
    </section>
  );
}
