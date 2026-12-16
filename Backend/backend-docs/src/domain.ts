import { BadRequestException, ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export const permissions = [
  "documents.view",
  "documents.write",
  "fleet.view",
  "fleet.write",
] as const;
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
export function field(value: unknown, label: string, max = 120) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new BadRequestException("Câmp invalid: " + label);
  return value.trim();
}
