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
