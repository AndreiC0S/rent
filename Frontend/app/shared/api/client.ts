import {
  clearApiCache,
  getCacheEntry,
  getInflight,
  invalidateAfterMutation,
  setCached,
  setInflight,
} from "./cache";

const DEFAULT_TTL_MS = 5 * 60 * 1000;
const baseUrl = () => process.env.NEXT_PUBLIC_API_URL || "/api";

if (typeof window !== "undefined") {
  window.addEventListener("rent:signed-out", () => clearApiCache());
}

export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const upper = method.toUpperCase();
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  if (upper === "GET" && !isForm) {
    const cached = getCacheEntry(path);
    if (cached && Date.now() - cached.at < DEFAULT_TTL_MS) {
      return cached.data as T;
    }
    const pending = getInflight<T>(path);
    if (pending) return pending;
  }

  const request = (async () => {
    const r = await fetch(baseUrl() + path, {
      method: upper,
      credentials: "include",
      headers:
        body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
      cache: "no-store",
    });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      if (r.status === 401 && path !== "/auth/login")
        window.dispatchEvent(new Event("rent:signed-out"));
      const message = Array.isArray(data?.message)
        ? data.message.join(" ")
        : data?.message;
      throw new Error(
        message ||
          (r.status === 404
            ? "Ruta nu există pe server. Repornește backend-ul (API Gateway și serviciile)."
            : r.status === 413
              ? "Documentul este prea mare."
              : `Serviciul nu răspunde (HTTP ${r.status}). Încearcă din nou.`),
      );
    }
    if (upper === "GET") setCached(path, data);
    else invalidateAfterMutation(path);
    return data as T;
  })();

  if (upper === "GET" && !isForm) setInflight(path, request);
  return request;
}

export async function downloadFile(path: string, filename: string) {
  const r = await fetch(baseUrl() + path, {
    credentials: "include",
    cache: "no-store",
  });
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event("rent:signed-out"));
    const data = await r.json().catch(() => null);
    throw new Error(data?.message || "Descărcarea a eșuat.");
  }
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export { clearApiCache, peekCached } from "./cache";
