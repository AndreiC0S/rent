import { api, type Car, type Page } from "@/shared/api";
import type { VehicleFilterState } from "./types";

export const vehicleParams = (
  query: string,
  filters: VehicleFilterState,
  page: number,
) => {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    pageSize: "10",
  });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return params.toString();
};

export const listCars = (query: string, filters: VehicleFilterState, page: number) =>
  api<Page<Car>>(`/rent/cars?${vehicleParams(query, filters, page)}`);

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
