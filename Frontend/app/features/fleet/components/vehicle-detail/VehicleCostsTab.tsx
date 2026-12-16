import { money } from "@/shared/api";
import { maintenanceKindLabels, severityLabels, type DamageReport, type MaintenanceRecord } from "@/features/maintenance/types";

export function VehicleCostsTab({
  maintenance,
  damage,
  loaded,
}: {
  maintenance: MaintenanceRecord[];
  damage: DamageReport[];
  loaded: boolean;
}) {
  const maintenanceCost = maintenance.reduce((sum, m) => sum + (m.cost || 0), 0);
  const damageCost = damage.reduce((sum, d) => sum + (d.cost || 0), 0);
  const items = [
    ...maintenance
      .filter((m) => m.cost != null)
      .map((m) => ({ id: `m${m.id}`, label: maintenanceKindLabels[m.kind] || m.kind, date: m.performedAt, cost: m.cost! })),
    ...damage
      .filter((d) => d.cost != null)
      .map((d) => ({ id: `d${d.id}`, label: `Daună ${severityLabels[d.severity] || d.severity}`, date: d.reportedAt, cost: d.cost! })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="vehicle-detail-costs">
      <div className="vehicle-detail-costs-summary">
        <div>
          <small>Total service &amp; reparații</small>
          <strong>{money(maintenanceCost)}</strong>
        </div>
        <div>
          <small>Total daune</small>
          <strong>{money(damageCost)}</strong>
        </div>
        <div>
          <small>Total general</small>
          <strong>{money(maintenanceCost + damageCost)}</strong>
        </div>
      </div>
      {items.map((item) => (
        <article key={item.id}>
          <div>
            <h3>{item.label}</h3>
          </div>
          <div>
            <strong>{money(item.cost)}</strong>
            <p>{new Date(item.date).toLocaleDateString("ro-RO")}</p>
          </div>
        </article>
      ))}
      {!items.length && loaded && <p>Niciun cost înregistrat pentru acest vehicul.</p>}
    </div>
  );
}
