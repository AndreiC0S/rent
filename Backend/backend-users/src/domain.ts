import { BadRequestException, ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export const permissions = [
  "dashboard.view",
  "bookings.view",
  "bookings.create",
  "bookings.manage",
  "fleet.view",
  "fleet.write",
  "documents.view",
  "documents.write",
  "clients.view",
  "clients.write",
  "accounts.manage",
  "users.manage",
  "roles.manage",
  "passwords.manage",
  "company.view",
  "company.write",
  "maintenance.view",
  "maintenance.write",
  "efactura.view",
  "efactura.write",
  "finance.view",
  "finance.write",
  "reports.view",
  "notifications.manage",
] as const;
export type Permission = (typeof permissions)[number];
export type Actor = {
  id: number;
  email: string;
  role: string;
  permissions: Permission[];
  active?: boolean;
};
/** Rolul care include mereu toate permisiunile și nu se poate edita. */
export const ADMIN_ROLE = "administrator";
export const roles: Record<string, Permission[]> = {
  client: ["bookings.view", "bookings.create"],
  agent: [
    "dashboard.view", "bookings.view", "bookings.create", "bookings.manage",
    "fleet.view", "documents.view", "documents.write", "clients.view", "clients.write",
  ],
  administrator: [...permissions],
  master: [...permissions],
  custom: [],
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
