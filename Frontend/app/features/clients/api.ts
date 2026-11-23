import { api, type Client, type Page } from "@/shared/api";
import type { Bank, CompanyLookup, Profile, Visit } from "./types";

const base = "/client/clients";

export const clientsListPath = (query: string, page: number) =>
  `${base}?q=${encodeURIComponent(query.trim())}&page=${page}&pageSize=10`;

export const listClients = (query: string, page: number) =>
  api<Page<Client>>(clientsListPath(query, page));
export const getClient = (id: number) => api<Profile>(base + "/" + id);
export const getClientHistory = (id: number) =>
  api<Visit[]>(base + "/" + id + "/history");
export const saveClient = (id: number | undefined, body: unknown) =>
  api<{ id: number }>(id ? base + "/" + id : base, id ? "PATCH" : "POST", body);
export const addBankAccount = (
  clientId: number,
  body: { iban: string; bank: string; currency: string },
) => api<{ id: number }>(base + "/" + clientId + "/banks", "POST", body);
export const companyLookup = (cui: string) =>
  api<CompanyLookup>(
    `/client/clients/company-lookup?cui=${encodeURIComponent(cui)}`,
  );
export type { Bank, Profile, Visit };
