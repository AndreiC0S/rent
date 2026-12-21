type Entry = { data: unknown; at: number };

const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export const cacheKey = (method: string, path: string) =>
  `${method.toUpperCase()} ${path}`;

export function peekCached<T>(path: string, method = "GET"): T | undefined {
  return store.get(cacheKey(method, path))?.data as T | undefined;
}

export function getCacheEntry(path: string, method = "GET") {
  return store.get(cacheKey(method, path));
}

export function setCached(path: string, data: unknown, method = "GET") {
  store.set(cacheKey(method, path), { data, at: Date.now() });
}

export function getInflight<T>(path: string, method = "GET") {
  return inflight.get(cacheKey(method, path)) as Promise<T> | undefined;
}

export function setInflight<T>(path: string, promise: Promise<T>, method = "GET") {
  const key = cacheKey(method, path);
  inflight.set(key, promise);
  // `.finally()` creează o promisiune nouă: fără `.catch` o eroare ar apărea ca „Uncaught (in promise)”,
  // deși apelantul o tratează pe promisiunea originală.
  promise
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    })
    .catch(() => {});
}

export function clearApiCache() {
  store.clear();
  inflight.clear();
}

export function invalidateApiCache(prefix: string) {
  for (const key of [...store.keys()]) {
    const path = key.slice(key.indexOf(" ") + 1);
    if (path === prefix || path.startsWith(prefix)) store.delete(key);
  }
  for (const key of [...inflight.keys()]) {
    const path = key.slice(key.indexOf(" ") + 1);
    if (path === prefix || path.startsWith(prefix)) inflight.delete(key);
  }
}

/** POST-uri care doar calculează (fără efecte): nu golesc cache-ul. */
const READ_ONLY_POSTS = ["/rent/quote"];

export function invalidateAfterMutation(path: string) {
  if (READ_ONLY_POSTS.includes(path)) return;
  if (path.startsWith("/client/")) invalidateApiCache("/client/");
  else if (path.startsWith("/rent/")) invalidateApiCache("/rent/");
  else if (path.startsWith("/docs/")) invalidateApiCache("/docs/");
  else if (
    path.startsWith("/auth/logout") ||
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register")
  )
    clearApiCache();
  else if (path.startsWith("/auth/")) invalidateApiCache("/auth/");
  else if (path.startsWith("/users/")) invalidateApiCache("/users/");
  else if (path.startsWith("/efactura/")) invalidateApiCache("/efactura/");
  else if (path.startsWith("/finance/")) invalidateApiCache("/finance/");
  else if (path.startsWith("/notify/")) invalidateApiCache("/notify/");
  else clearApiCache();
}
