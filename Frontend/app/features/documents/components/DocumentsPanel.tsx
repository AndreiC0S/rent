import { DEADLINE_WARNING_DAYS, type Car } from "@/shared/api";

export type Deadline = {
  c: Car;
  label: string;
  d: string;
  days: number;
};

export function DocumentsPanel({ deadlines }: { deadlines: Deadline[] }) {
  const upcoming = deadlines.filter((d) => d.days <= DEADLINE_WARNING_DAYS);
  return (
    <section className="panel">
      <h2>Documente</h2>
      <p>Documentele vehiculelor care expiră în următoarele {DEADLINE_WARNING_DAYS} de zile sau care au expirat deja.</p>
      {upcoming.map(({ c, label, d, days }) => (
        <article key={c.id + label}>
          <div>
            <small>
              {c.plate} · {c.make} {c.model}
            </small>
            <h3>{label}</h3>
          </div>
          <div>
            <strong>{d}</strong>
            <p className={days < 0 ? "warn is-expired" : "warn"}>
              {days < 0
                ? "Expirat"
                : days === 0
                  ? "Expiră azi"
                  : "Expiră în " + days + " zile"}
            </p>
          </div>
        </article>
      ))}
      {!upcoming.length && (
        <p>Niciun document nu expiră în următoarele {DEADLINE_WARNING_DAYS} de zile.</p>
      )}
    </section>
  );
}
