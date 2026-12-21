import type { ResourceKind } from "@/shared/api";

export type CompanyFeatures = {
  /** Tipurile de resurse cu care lucrează firma, în ordinea vehicle, apartment, equipment. */
  enabledKinds: ResourceKind[];
  /** Modulul RO e-Factura (conexiune ANAF + facturi SPV). */
  efacturaEnabled: boolean;
};

export type CompanySettings = CompanyFeatures & {
  name: string | null;
  cui: string | null;
  registrationNumber: string | null;
  address: string | null;
  representative: string | null;
  updatedAt: string | null;
};
