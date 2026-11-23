import type { VehicleFilterState } from "../types";
import { emptyVehicleFilters } from "../types";

export function VehicleFiltersPanel({
  value,
  onChange,
}: {
  value: VehicleFilterState;
  onChange: (value: VehicleFilterState) => void;
}) {
  const field = (key: keyof VehicleFilterState, next: string) =>
    onChange({ ...value, [key]: next });
  return (
    <section className="vehicle-filter-panel" aria-label="Filtre vehicul">
      <div className="vehicle-filter-grid">
        <label>
          Caroserie
          <select value={value.body} onChange={(e) => field("body", e.target.value)}>
            <option value="">Toate</option>
            {[
              "Hatchback",
              "Sedan",
              "Break",
              "SUV",
              "Crossover",
              "Coupé",
              "Coupe",
              "Cabriolet",
              "Monovolum",
              "Microbuz",
              "Utilitară",
              "Pickup",
              "Altele",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Combustibil / motor
          <select value={value.fuel} onChange={(e) => field("fuel", e.target.value)}>
            <option value="">Toate</option>
            {[
              "Benzină",
              "Motorină",
              "Diesel",
              "Hibrid",
              "Hibrid plug-in",
              "Electric",
              "GPL",
              "GNC",
              "Hidrogen",
              "Altele",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Transmisie
          <select
            value={value.transmission}
            onChange={(e) => field("transmission", e.target.value)}
          >
            <option value="">Toate</option>
            {["Manuală", "Automată"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Tracțiune
          <select value={value.drive} onChange={(e) => field("drive", e.target.value)}>
            <option value="">Toate</option>
            {["Față", "Spate", "Integrală", "4x4"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Tarif maxim/zi
          <input
            type="number"
            min="0"
            value={value.rateMax}
            onChange={(e) => field("rateMax", e.target.value)}
          />
        </label>
        <button
          type="button"
          className="secondary"
          onClick={() => onChange({ ...emptyVehicleFilters })}
        >
          Resetează filtrele
        </button>
      </div>
    </section>
  );
}
