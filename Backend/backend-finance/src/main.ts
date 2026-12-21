import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { Finance } from "./controller";
import { ExchangeRate } from "./entities/exchange-rate.entity";
import { Payment } from "./entities/payment.entity";
import { FinanceService } from "./finance.service";
import { RatesService } from "./rates.service";
import { ReportsService } from "./reports.service";
import { Health, internalKey } from "./server";

/**
 * backend-finance: încasări, restituiri, garanții, cursuri BNR și rapoarte.
 * Tabele proprii: payments, exchange_rates. Citește prin SQL: bookings, booking_records, cars,
 * maintenance_records, damage_reports, users.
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

const entities = [Payment, ExchangeRate];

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
  controllers: [Health, Finance],
  providers: [RatesService, FinanceService, ReportsService],
})
class FinanceModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(FinanceModule);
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
  const port = Number(process.env.FINANCE_PORT || 4319);
  await app.listen(port, "127.0.0.1");
  console.log(`FinanceModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
