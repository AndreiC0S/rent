export type ReservationClientForm = {
  kind: "individual" | "company";
  surname: string;
  givenName: string;
  company: string;
  phone: string;
  identifier: string;
  county: string;
  city: string;
  street: string;
};
export type CompanyLookup = {
  cui: string;
  companyName: string;
  street: string;
  city: string;
  county: string;
  phone: string;
  registrationStatus: string;
  source: "ANAF";
};
export const emptyReservationClient = (): ReservationClientForm => ({
  kind: "individual",
  surname: "",
  givenName: "",
  company: "",
  phone: "",
  identifier: "",
  county: "",
  city: "",
  street: "",
});
export type BookingView = "reservations" | "active" | "finalized";
