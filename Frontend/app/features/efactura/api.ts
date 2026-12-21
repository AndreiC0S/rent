import { api, downloadFile, invalidateApiCache, type Page } from "@/shared/api";
import type { AnafEnvironment, EfacturaInvoice, EfacturaSettings, SyncResult } from "./types";

export const getEfacturaSettings = () => api<EfacturaSettings>("/efactura/settings");

export const saveEfacturaSettings = (body: {
  environment?: AnafEnvironment;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  cif?: string;
}) => api<EfacturaSettings>("/efactura/settings", "PUT", body);

export const startAnafConnect = (returnOrigin: string) =>
  api<{ url: string }>("/efactura/connect", "POST", { returnOrigin });

export const checkAnafConfig = () =>
  api<{ ok: boolean; message: string }>("/efactura/check", "POST", {});

export const importAnafRefreshToken = (refreshToken: string) =>
  api<EfacturaSettings>("/efactura/import-token", "POST", { refreshToken });

/** Callback URL-ul de înregistrat la ANAF: ruta publică din gateway, care schimbă codul pe token. */
export function anafCallbackUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL || "/api";
  const absolute = /^https?:\/\//.test(base) ? base : `${window.location.origin}${base}`;
  return `${absolute.replace(/\/+$/, "")}/efactura/oauth/callback`;
}

export const testAnafConnection = () =>
  api<{ ok: boolean; message: string; serialCertificate: string | null }>("/efactura/test", "POST", {});

export const disconnectAnaf = () => api<EfacturaSettings>("/efactura/disconnect", "POST", {});

export const syncEfactura = (days: number) => api<SyncResult>("/efactura/sync", "POST", { days });

export function listEfacturaInvoices(params: {
  direction?: "received" | "sent";
  q?: string;
  page: number;
  pageSize: number;
}) {
  const query = new URLSearchParams({ page: String(params.page), pageSize: String(params.pageSize) });
  if (params.direction) query.set("direction", params.direction);
  if (params.q?.trim()) query.set("q", params.q.trim());
  return api<Page<EfacturaInvoice> & { environment: AnafEnvironment }>(`/efactura/invoices?${query}`);
}

export const downloadEfacturaFile = (invoice: EfacturaInvoice, kind: "pdf" | "xml") =>
  downloadFile(
    `/efactura/invoices/${invoice.id}/${kind}`,
    `${(invoice.number || `factura-${invoice.anafMessageId}`).replace(/[^\w.-]+/g, "_")}.${kind}`,
  );

export type TestInvoiceResult = { number: string; uploadIndex: string; net: number; vat: number; total: number };
export type UploadStatus = { state: string; downloadId: string | null; errors: string[] };

/** Doar în mediul de test ANAF: generează, validează și încarcă o factură cu firma ca vânzător și cumpărător. */
export const sendTestInvoice = (body: {
  county: string;
  city: string;
  street: string;
  vatPayer: boolean;
  description?: string;
  price: number;
}) => api<TestInvoiceResult>("/efactura/test-invoice", "POST", body);

export const getUploadStatus = (index: string) => {
  invalidateApiCache(`/efactura/uploads/${index}`);
  return api<UploadStatus>(`/efactura/uploads/${index}`);
};
