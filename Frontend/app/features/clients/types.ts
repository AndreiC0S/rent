import type { Booking, Client, ClientKind } from "@/shared/api";

export type Bank = { id: number; bank: string | null; iban: string; currency: string };
export type Profile = Client & {
  surname: string | null;
  givenName: string | null;
  company: string | null;
  identifier: string | null;
  city: string | null;
  county: string | null;
  street: string | null;
  banks: Bank[];
};
export type Visit = Pick<
  Booking,
  | "id"
  | "start"
  | "finish"
  | "make"
  | "name"
  | "kind"
  | "currency"
  | "model"
  | "plate"
  | "amount"
  | "status"
  | "creatorEmail"
  | "createdAt"
>;
export type CompanyLookup = {
  cui: string;
  companyName: string;
  tradeRegistration: string;
  street: string;
  city: string;
  county: string;
  phone: string;
  registrationStatus: string;
  source: "ANAF";
};
export const kindNames: Record<ClientKind, string> = {
  individual: "Persoană fizică",
  company: "Persoană juridică",
};
