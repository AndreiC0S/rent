import { day, docs, DEADLINE_WARNING_DAYS, type Car } from "@/shared/api";

export function VehicleDocumentsTab({ car }: { car: Car }) {
  const today = Date.parse(day());
  const entries = Object.entries(docs)
    .map(([key, label]) => {
      const value = car.docs[key];
      const days = value ? Math.round((Date.parse(value) - today) / 86400000) : null;
      return { key, label, value, days };
    })
    .sort((a, b) => (a.value || "9999").localeCompare(b.value || "9999"));

  return (
    <div className="vehicle-detail-docs">
      {entries.map((d) => (
        <article key={d.key}>
          <div>
            <h3>{d.label}</h3>
          </div>
          <div>
            <strong>{d.value || "—"}</strong>
            {d.days != null && (
              <p className={d.days <= DEADLINE_WARNING_DAYS ? "warn" : ""}>
                {d.days < 0 ? "Expirat" : d.days === 0 ? "Expiră azi" : `Expiră în ${d.days} zile`}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
