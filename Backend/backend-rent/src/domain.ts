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
] as const;
export type Permission = (typeof permissions)[number];
export type Actor = {
  id: number;
  email: string;
  role: string;
  permissions: Permission[];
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
export function isoDay(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new BadRequestException("Data este invalidă.");
  return value;
}
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(
    new Date(),
  );
/** Momentul curent la București, „YYYY-MM-DD HH:MM:SS” (același format ca coloanele DATETIME locale). */
export const now = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .replace("T", " ");
