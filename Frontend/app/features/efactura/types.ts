export type AnafEnvironment = "test" | "prod";

export const environmentLabels: Record<AnafEnvironment, string> = {
  test: "Test",
  prod: "Producție",
};

export type EfacturaSettings = {
  environment: AnafEnvironment;
  clientId: string | null;
  hasClientSecret: boolean;
  redirectUri: string | null;
  cif: string | null;
  companyCui: string | null;
  effectiveCif: string | null;
  connected: boolean;
  tokenExpiresAt: string | null;
  refreshExpiresAt: string | null;
  connectedAt: string | null;
  connectedBy: string | null;
  lastSyncAt: string | null;
  updatedAt: string | null;
};

export type EfacturaInvoice = {
  id: number;
  environment: AnafEnvironment;
  anafMessageId: string;
  anafUploadId: string | null;
  direction: "received" | "sent";
  messageDate: string | null;
  documentType: "invoice" | "credit_note";
  number: string | null;
  issueDate: string | null;
  dueDate: string | null;
  supplierName: string | null;
  supplierCif: string | null;
  customerName: string | null;
  customerCif: string | null;
  currency: string | null;
  totalWithoutVat: string | null;
  vatAmount: string | null;
  totalAmount: string | null;
};

export type SyncResult = {
  environment: AnafEnvironment;
  days: number;
  messages: number;
  invoiceMessages: number;
  imported: number;
  alreadyImported: number;
  failed: number;
  errors: string[];
  /** Mesajele din SPV pe tipuri (FACTURA TRIMISA, FACTURA PRIMITA, ERORI FACTURA…). */
  types?: { type: string; count: number }[];
  /** Încărcări respinse de ANAF, cu textul erorilor. */
  rejected?: { id: string; uploadId: string | null; date: string | null; details: string; errors: string[] }[];
};
