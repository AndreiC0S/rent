export type VehicleFilterState = Record<
  "body" | "fuel" | "transmission" | "drive" | "rateMax",
  string
>;
export const emptyVehicleFilters: VehicleFilterState = {
  body: "",
  fuel: "",
  transmission: "",
  drive: "",
  rateMax: "",
};
