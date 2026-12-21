export type VehicleFilterState = Record<
  "kind" | "locationId" | "body" | "fuel" | "transmission" | "drive" | "rateMax" | "state",
  string
>;
export const emptyVehicleFilters: VehicleFilterState = {
  kind: "",
  locationId: "",
  body: "",
  fuel: "",
  transmission: "",
  drive: "",
  rateMax: "",
  state: "",
};

export const bodyTypes = [
  "Hatchback",
  "Sedan",
  "Break",
  "SUV",
  "Crossover",
  "Coupé",
  "Cabriolet",
  "Monovolum",
  "Microbuz",
  "Utilitară",
  "Pickup",
  "Altele",
] as const;

export const stateLabels: Record<string, string> = {
  ready: "Disponibilă",
  service: "În service",
  inspection: "Necesită verificare",
};
