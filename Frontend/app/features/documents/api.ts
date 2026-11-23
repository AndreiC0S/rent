import { api, downloadFile } from "@/shared/api";

export type DocTemplate = {
  id: number;
  label: string;
  activeVersionId: number | null;
  version: number | null;
  originalName: string | null;
  hasContent?: boolean;
  variables: string[];
  createdBy: number;
  createdAt: string;
  updatedAt: string;
};

export type TemplateDetail = {
  id: number;
  label: string;
  versionId: number;
  version: number;
  originalName: string | null;
  contentHtml: string;
  variables: string[];
  hasDocx: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TemplateVariable = {
  key: string;
  label: string;
  group: string;
};

export type GeneratedContract = {
  id: number;
  templateId: number;
  templateVersionId: number;
  bookingId: number | null;
  clientId: number | null;
  vehicleId: number | null;
  label: string;
  templateLabel: string;
  version: number;
  extras: Record<string, string>;
  createdBy: number;
  createdAt: string;
};

export type ContractPreview = {
  templateId: number;
  versionId: number;
  version: number;
  variables: string[];
  bookingId: number | null;
  clientId: number | null;
  vehicleId: number | null;
  filled: Record<string, string>;
  missing: string[];
  known: string[];
  catalog?: TemplateVariable[];
};

export const listTemplates = () => api<DocTemplate[]>("/docs/templates");
export const getTemplate = (id: number) =>
  api<TemplateDetail>(`/docs/templates/${id}`);
export const listVariables = () =>
  api<{ variables: TemplateVariable[] }>("/docs/templates/variables");
export const createTemplate = (label: string, file?: File) => {
  if (file) {
    const body = new FormData();
    body.set("label", label);
    body.set("file", file);
    return api<{ id: number; variables: string[] }>("/docs/templates", "POST", body);
  }
  return api<{ id: number; variables: string[] }>("/docs/templates", "POST", {
    label,
  });
};
export const saveTemplateContent = (id: number, contentHtml: string) =>
  api<{ ok: boolean; variables: string[] }>(
    `/docs/templates/${id}/content`,
    "PUT",
    { contentHtml },
  );
export const updateTemplate = (id: number, payload: { label?: string; file?: File }) => {
  const body = new FormData();
  if (payload.label) body.set("label", payload.label);
  if (payload.file) body.set("file", payload.file);
  return api(`/docs/templates/${id}`, "PATCH", body);
};
export const deleteTemplate = (id: number) =>
  api(`/docs/templates/${id}`, "DELETE");
export const downloadTemplate = (id: number, filename: string) =>
  downloadFile(`/docs/templates/${id}/download`, filename);

export const listContracts = (query?: { bookingId?: number; clientId?: number }) => {
  const params = new URLSearchParams();
  if (query?.bookingId) params.set("bookingId", String(query.bookingId));
  if (query?.clientId) params.set("clientId", String(query.clientId));
  const q = params.toString();
  return api<GeneratedContract[]>("/docs/contracts" + (q ? `?${q}` : ""));
};
export const previewContract = (body: {
  templateId: number;
  bookingId?: number;
  clientId?: number;
  vehicleId?: number;
}) => api<ContractPreview>("/docs/contracts/preview", "POST", body);
export const generateContract = (body: {
  templateId: number;
  bookingId?: number;
  clientId?: number;
  vehicleId?: number;
  label?: string;
  extras?: Record<string, string>;
}) => api<{ id: number; label: string }>("/docs/contracts", "POST", body);
export const downloadContract = (id: number, filename: string) =>
  downloadFile(`/docs/contracts/${id}/download`, filename);
export const deleteContract = (id: number) =>
  api(`/docs/contracts/${id}`, "DELETE");
