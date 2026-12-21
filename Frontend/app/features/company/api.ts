import { api, type ResourceKind } from "@/shared/api";
import type { CompanyFeatures, CompanySettings } from "./types";

export const getCompany = () => api<CompanySettings>("/company");
export const getCompanyFeatures = () => api<CompanyFeatures>("/company/features");
export const saveCompany = (body: {
  name?: string;
  cui?: string;
  registrationNumber?: string;
  address?: string;
  representative?: string;
  enabledKinds?: ResourceKind[];
  efacturaEnabled?: boolean;
}) => api<CompanySettings>("/company", "PUT", body);
