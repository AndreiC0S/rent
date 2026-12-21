import { ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export type Permission = "finance.view" | "finance.write" | "reports.view" | "bookings.view";
export type Actor = { id: number; email: string; role: string; permissions: string[] };

export function actor(req: Request): Actor {
  return JSON.parse(String(req.headers["x-actor"]));
}
export function requirePermission(req: Request, permission: Permission) {
  if (!actor(req).permissions.includes(permission)) throw new ForbiddenException("Permisiune insuficientă.");
}

export const CURRENCIES = ["RON", "EUR", "USD", "GBP"] as const;
export const PAYMENT_KINDS = ["payment", "refund", "deposit_hold", "deposit_release", "deposit_retain"] as const;
export const PAYMENT_METHODS = ["cash", "card", "transfer", "online", "other"] as const;

export const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(new Date());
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
  }).format(new Date());
