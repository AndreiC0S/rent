import { docs, type Car } from "@/shared/api";
import { VehicleFields, detailValues } from "./VehicleFields";

export function VehicleForm({
  car,
  save,
  close,
}: {
  car?: Car;
  save: (b: Record<string, unknown>) => Promise<void>;
  close: () => void;
}) {
  return (
    <form
      className="panel vehicle-form"
      onInvalidCapture={(event) => {
        const section = (event.target as HTMLElement).closest("details");
        if (section) section.open = true;
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const b = Object.fromEntries(data);
        await save({
          make: b.make,
          model: b.model,
          plate: b.plate,
          rate: b.rate,
          state: b.state,
          details: detailValues(data),
          docs: Object.fromEntries(Object.keys(docs).map((k) => [k, b[k]])),
        });
      }}
    >
      <h2>{car ? "Editează vehiculul" : "Adaugă un vehicul"}</h2>
      <div className="grid">
        {(
          [
            ["make", "Marcă"],
            ["model", "Model"],
            ["plate", "Înmatriculare"],
            ["rate", "Tarif zilnic (RON)"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              name={k}
              type={k === "rate" ? "number" : "text"}
              min=".01"
              step=".01"
              required
              defaultValue={String(car?.[k as keyof Car] ?? "")}
            />
          </label>
        ))}
        <label>
          Stare
          <select name="state" defaultValue={car?.state || "ready"}>
            <option value="ready">În flotă</option>
            <option value="service">În service</option>
            <option value="inspection">Necesită verificare</option>
          </select>
        </label>
      </div>
      <VehicleFields car={car} />
      <details className="field-group">
        <summary>Termene de expirare</summary>
        <div className="grid">
          {Object.entries(docs).map(([k, v]) => (
            <label key={k}>
              {v}
              <input type="date" name={k} defaultValue={car?.docs[k] || ""} />
            </label>
          ))}
        </div>
      </details>
      <div className="actions">
        <button>Salvează vehiculul</button>
        <button type="button" className="secondary" onClick={close}>
          Închide
        </button>
      </div>
    </form>
  );
}
