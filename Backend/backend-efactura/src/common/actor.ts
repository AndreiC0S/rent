import { ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export const permissions = ["efactura.view", "efactura.write"] as const;
export type Permission = (typeof permissions)[number];

/** Utilizatorul autentificat, transmis de API Gateway în antetul `x-actor`. */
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
  if (!actor(req).permissions.includes(permission)) throw new ForbiddenException("Permisiune insuficientă.");
}
