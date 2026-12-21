import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { Notify } from "./controller";
import { NotifySettings, NotifyTemplate, OutboxMessage } from "./entities";
import { NotifyService } from "./notify.service";
import { Health, internalKey } from "./server";

/**
 * backend-notify: notificări email (confirmări, reamintiri, plăți, documente care expiră).
 * Tabele proprii: notify_settings, notify_templates, notify_outbox. Citește prin SQL: bookings, booking_records,
 * cars, rental_clients, locations, payments, company_settings. SMTP doar din .env.
 * Fără DB_* în .env-ul propriu, preia conexiunea la bază din backend-rent/.env (aceeași bază).
 */
try {
  process.loadEnvFile(".env");
} catch {}
// Conexiunea la bază lipsește din .env-ul propriu? O completăm din backend-rent (aceeași bază; nu suprascrie nimic).
if (!process.env.DB_DATABASE)
  try {
    process.loadEnvFile("../backend-rent/.env");
  } catch {}

const entities = [NotifySettings, NotifyTemplate, OutboxMessage];

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: "mysql",
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_DATABASE,
      ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
      entities,
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature(entities),
  ],
  controllers: [Health, Notify],
  providers: [NotifyService],
})
class NotifyModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(NotifyModule);
  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, transformOptions: { enableImplicitConversion: true } }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.header("x-internal-key") !== key) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  const port = Number(process.env.NOTIFY_PORT || 4320);
  await app.listen(port, "127.0.0.1");
  console.log(`NotifyModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
