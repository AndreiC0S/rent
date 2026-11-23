import { Controller, Get } from "@nestjs/common";
@Controller()
export class Health {
  @Get("health") health() {
    return { ok: true, instance: process.env.INSTANCE_ID };
  }
}

export function internalKey() {
  if (!process.env.INTERNAL_KEY)
    throw new Error("Pornește aplicația cu npm start.");
  return process.env.INTERNAL_KEY;
}
