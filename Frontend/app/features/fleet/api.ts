import { api, type Car, type Page, type VehicleBlock } from "@/shared/api";
import { emptyVehicleFilters, type VehicleFilterState } from "./types";

export const FLEET_PAGE_SIZE = 10;

export const vehicleParams = (
  query: string,
  filters: VehicleFilterState,
  page: number,
  pageSize: number = FLEET_PAGE_SIZE,
) => {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    pageSize: String(pageSize),
  });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return params.toString();
};

export const listCars = (
  query: string,
  filters: VehicleFilterState,
  page: number,
  pageSize?: number,
) => api<Page<Car>>(`/rent/cars?${vehicleParams(query, filters, page, pageSize)}`);

/** Fetches the whole fleet (independent of the Fleet grid's own page/search/filter state) so
 * document-expiry widgets (Dashboard, "Documente" tab) always reflect every vehicle. */
export const listAllCars = () =>
  api<Page<Car>>(`/rent/cars?${vehicleParams("", emptyVehicleFilters, 1, 100)}`);

export const listAvailableCars = (
  from: string,
  to: string,
  query: string,
  filters: VehicleFilterState,
  page: number,
) =>
  api<Page<Car>>(
    `/rent/available?from=${from}&to=${to}&${vehicleParams(query, filters, page)}`,
  );

export const fleetSummary = () =>
  api<{ total: number; available: number; service: number; rented: number }>(
    "/rent/fleet-summary",
  );

export const saveCar = (id: number | null, body: unknown) =>
  api("/rent/cars" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);

export const vehicleImageUrl = (key: string) =>
  (process.env.NEXT_PUBLIC_API_URL || "/api") + "/docs/vehicle-images/" + key;

export const uploadVehicleImage = (file: File) => {
  const body = new FormData();
  body.set("file", file);
  return api<{ key: string }>("/docs/vehicle-images", "POST", body);
};

export const deleteVehicleImage = (key: string) =>
  api(`/docs/vehicle-images/${key}`, "DELETE");

export const listVehicleBlocks = (vehicleId: number) =>
  api<VehicleBlock[]>(`/rent/vehicle-blocks?vehicleId=${vehicleId}`);

export const createVehicleBlock = (body: { vehicleId: number; from: string; to: string; reason?: string }) =>
  api<{ id: number }>("/rent/vehicle-blocks", "POST", body);

export const deleteVehicleBlock = (id: number) =>
  api(`/rent/vehicle-blocks/${id}`, "DELETE");
