import type { Car } from "@/shared/api";

export type Deadline = {
  c: Car;
  label: string;
  d: string;
  days: number;
};

export function DocumentsPanel({ deadlines }: { deadlines: Deadline[] }) {
  return (
    <section className="panel">
      <h2>Calendar expirări</h2>
      {deadlines.map(({ c, label, d, days }) => (
        <article key={c.id + label}>
          <div>
            <small>
              {c.plate} · {c.make} {c.model}
            </small>
            <h3>{label}</h3>
          </div>
          <div>
            <strong>{d}</strong>
            <p className={days <= 30 ? "warn" : ""}>
              {days < 0
                ? "Expirat"
                : days === 0
                  ? "Expiră azi"
                  : "Expiră în " + days + " zile"}
            </p>
          </div>
        </article>
      ))}
      {!deadlines.length && (
        <p>Datele de expirare se completează în fișa vehiculului.</p>
      )}
    </section>
  );
}
