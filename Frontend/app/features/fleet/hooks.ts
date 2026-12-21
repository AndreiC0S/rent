import { useEffect, useState } from "react";
import type { RentLocation, ResourceMeta } from "@/shared/api";
import { listLocations, resourceMeta } from "./api";

/** Tipurile, câmpurile pe tip și locațiile, încărcate o dată (cache-ul API le păstrează 5 minute). */
export function useResourceMeta() {
  const [meta, setMeta] = useState<ResourceMeta | null>(null);
  const [locations, setLocations] = useState<RentLocation[]>([]);
  useEffect(() => {
    let live = true;
    resourceMeta()
      .then((m) => live && setMeta(m))
      .catch(() => {});
    listLocations()
      .then((l) => live && setLocations(l))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return { meta, locations };
}
