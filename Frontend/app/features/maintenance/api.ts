import { api } from "@/shared/api";
import type { DamageReport, MaintenanceRecord } from "./types";

export const listMaintenanceOpen = () =>
  api<{ maintenance: MaintenanceRecord[]; damage: DamageReport[] }>(
    "/maintenance/open",
  );

export const listMaintenanceRecords = (vehicleId?: number) =>
  api<MaintenanceRecord[]>(
    "/maintenance/records" + (vehicleId ? `?vehicleId=${vehicleId}` : ""),
  );

export const createMaintenanceRecord = (body: unknown) =>
  api("/maintenance/records", "POST", body);

export const updateMaintenanceRecord = (id: number, body: unknown) =>
  api(`/maintenance/records/${id}`, "PATCH", body);

export const listDamageReports = (vehicleId?: number) =>
  api<DamageReport[]>(
    "/maintenance/damage" + (vehicleId ? `?vehicleId=${vehicleId}` : ""),
  );

export const createDamageReport = (body: unknown) =>
  api("/maintenance/damage", "POST", body);

export const updateDamageReport = (id: number, body: unknown) =>
  api(`/maintenance/damage/${id}`, "PATCH", body);
