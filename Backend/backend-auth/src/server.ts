import { Controller, Get, Logger, Type } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { Request, Response, NextFunction } from "express";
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
export async function startInternal(module: Type, port: number) {
  const key = internalKey();
  const app = await NestFactory.create(module);
  app.enableShutdownHooks();
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.header("x-internal-key") !== key) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  await app.listen(port, "127.0.0.1");
  Logger.log(`${module.name} rulează pe http://127.0.0.1:${port}`, "Bootstrap");
}
