import { api, type Car, type Page, type RentLocation, type ResourceMeta, type VehicleBlock } from "@/shared/api";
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
) => api<Page<Car>>(`/rent/resources?${vehicleParams(query, filters, page, pageSize)}`);

/** Fetches the whole fleet (independent of the Fleet grid's own page/search/filter state) so
 * document-expiry widgets (Dashboard, "Documente" tab) always reflect every vehicle. */
export const listAllCars = () =>
  api<Page<Car>>(`/rent/resources?${vehicleParams("", emptyVehicleFilters, 1, 100)}`);

export const listAvailableCars = (
  from: string,
  to: string,
  query: string,
  filters: VehicleFilterState,
  page: number,
  times?: { fromTime?: string; toTime?: string },
) =>
  api<Page<Car>>(
    `/rent/available?from=${from}&to=${to}` +
      (times?.fromTime ? `&fromTime=${times.fromTime}` : "") +
      (times?.toTime ? `&toTime=${times.toTime}` : "") +
      `&${vehicleParams(query, filters, page)}`,
  );

export type FleetCounts = { total: number; available: number; service: number; rented: number };
export type FleetSummary = FleetCounts & { byKind?: Record<string, FleetCounts> };
export const fleetSummary = () => api<FleetSummary>("/rent/fleet-summary");

export const saveCar = (id: number | null, body: unknown) =>
  api<{ ok: true; id: number }>("/rent/resources" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);

export const setResourceState = (id: number, state: string) =>
  api(`/rent/resources/${id}/state`, "PATCH", { state });

export const resourceMeta = () => api<ResourceMeta>("/rent/meta");

export const listLocations = () => api<RentLocation[]>("/rent/locations");

export const saveLocation = (id: number | null, body: { name: string; address?: string; phone?: string; active?: boolean }) =>
  api<RentLocation>("/rent/locations" + (id ? "/" + id : ""), id ? "PATCH" : "POST", body);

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
