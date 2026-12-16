import { money } from "@/shared/api";
import { maintenanceKindLabels, severityLabels, type DamageReport, type MaintenanceRecord } from "@/features/maintenance/types";

export function VehicleMaintenanceTab({
  maintenance,
  damage,
  loaded,
}: {
  maintenance: MaintenanceRecord[];
  damage: DamageReport[];
  loaded: boolean;
}) {
  return (
    <div className="vehicle-detail-maintenance">
      <h3>Service &amp; reparații</h3>
      {maintenance.map((m) => (
        <article key={m.id}>
          <div>
            <h3>{maintenanceKindLabels[m.kind] || m.kind}</h3>
            <small>{m.description}</small>
          </div>
          <div>
            <strong>{m.cost != null ? money(m.cost) : "—"}</strong>
            <p>{new Date(m.performedAt).toLocaleDateString("ro-RO")}</p>
          </div>
        </article>
      ))}
      {!maintenance.length && loaded && <p>Nicio intervenție înregistrată.</p>}
      <h3>Daune</h3>
      {damage.map((d) => (
        <article key={d.id}>
          <div>
            <h3>{severityLabels[d.severity] || d.severity}</h3>
            <small>{d.description}</small>
          </div>
          <div>
            <strong>{d.cost != null ? money(d.cost) : "—"}</strong>
            <p>{new Date(d.reportedAt).toLocaleDateString("ro-RO")}</p>
          </div>
        </article>
      ))}
      {!damage.length && loaded && <p>Nicio daună raportată.</p>}
    </div>
  );
}
