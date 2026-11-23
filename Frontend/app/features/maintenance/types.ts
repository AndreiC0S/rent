export type MaintenanceRecord = {
  id: number;
  vehicleId: number;
  kind: string;
  description: string;
  cost: number | null;
  odometer: number | null;
  performedAt: string;
  performedBy: string | null;
  status: string;
  createdBy: number;
  createdAt: string;
  make?: string;
  model?: string;
  plate?: string;
};

export type DamageReport = {
  id: number;
  vehicleId: number;
  bookingId: number | null;
  severity: string;
  description: string;
  cost: number | null;
  reportedAt: string;
  status: string;
  createdBy: number;
  createdAt: string;
  make?: string;
  model?: string;
  plate?: string;
};

export const maintenanceKindLabels: Record<string, string> = {
  service: "Revizie",
  repair: "Reparație",
  other: "Altceva",
};

export const severityLabels: Record<string, string> = {
  minor: "Minoră",
  major: "Majoră",
};
