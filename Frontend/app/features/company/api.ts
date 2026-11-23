import { api } from "@/shared/api";
import type { CompanySettings } from "./types";

export const getCompany = () => api<CompanySettings>("/company");
export const saveCompany = (body: {
  name?: string;
  cui?: string;
  registrationNumber?: string;
  address?: string;
  representative?: string;
}) => api<CompanySettings>("/company", "PUT", body);
