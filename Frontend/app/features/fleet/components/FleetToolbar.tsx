import { useResourceMeta } from "../hooks";
import { bodyTypes, stateLabels, type VehicleFilterState } from "../types";
import { VehicleFiltersPanel } from "./VehicleFilters";
import { useCompanyFeatures } from "@/features/company/features";

export function FleetToolbar({
  carQuery,
  fleetFilters,
  onQuery,
  onFilters,
  onRefresh,
}: {
  carQuery: string;
  fleetFilters: VehicleFilterState;
  onQuery: (value: string) => void;
  onFilters: (value: VehicleFilterState) => void;
  onRefresh: () => void;
}) {
  const { locations } = useResourceMeta();
  const field = (key: keyof VehicleFilterState, next: string) =>
    onFilters({ ...fleetFilters, [key]: next });
  const companyFeatures = useCompanyFeatures();
  // Cu un singur tip activat nu există selector de tip: filtrele lui se văd mereu.
  const kind = fleetFilters.kind || (companyFeatures.multiKind ? "" : companyFeatures.enabledKinds[0]);
  const vehicles = kind === "vehicle";
  return (
    <div className="fleet-quick-filters">
      <label className="fleet-search">
        Caută
        <input
          type="search"
          value={carQuery}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Denumire, marcă, număr, adresă, serie"
        />
      </label>
      <label>
        Stare
        <select value={fleetFilters.state} onChange={(e) => field("state", e.target.value)}>
          <option value="">Toate</option>
          {Object.entries(stateLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {locations.length > 0 && (
        <label>
          Locație
          <select value={fleetFilters.locationId} onChange={(e) => field("locationId", e.target.value)}>
            <option value="">Toate</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
      )}
      {vehicles && (
        <>
          <label>
            Caroserie
            <select value={fleetFilters.body} onChange={(e) => field("body", e.target.value)}>
              <option value="">Toate</option>
              {bodyTypes.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <details className="fleet-advanced-filters">
            <summary title="Filtre avansate" aria-label="Filtre avansate">⚙ Alte filtre</summary>
            <VehicleFiltersPanel value={fleetFilters} onChange={onFilters} />
          </details>
        </>
      )}
      <button type="button" className="secondary" title="Reîmprospătează" aria-label="Reîmprospătează" onClick={onRefresh}>
        ⟳
      </button>
    </div>
  );
}
