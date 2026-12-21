import { ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export const permissions = ["company.view", "company.write"] as const;
export type Permission = (typeof permissions)[number];
export type Actor = {
  id: number;
  email: string;
  role: string;
  permissions: string[];
};
export function actor(req: Request): Actor {
  return JSON.parse(String(req.headers["x-actor"]));
}
export function requirePermission(req: Request, permission: Permission) {
  if (!actor(req).permissions.includes(permission))
    throw new ForbiddenException("Permisiune insuficientă.");
}

/** Tipurile de resurse pe care le poate închiria firma (aceleași valori ca `cars.kind` din backend-rent). */
export const RESOURCE_KINDS = ["vehicle", "apartment", "equipment"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export const KIND_LABELS: Record<ResourceKind, string> = {
  vehicle: "vehicule",
  apartment: "apartamente",
  equipment: "utilaje",
};

/** Citește CSV-ul din coloană în ordinea canonică; o valoare goală sau stricată înseamnă doar vehicule. */
export function parseKinds(value: string | null | undefined): ResourceKind[] {
  const set = new Set(String(value ?? "").split(","));
  const kinds = RESOURCE_KINDS.filter((k) => set.has(k));
  return kinds.length ? kinds : ["vehicle"];
}
