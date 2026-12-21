import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { assertSecretKey } from "./common/crypto";
import { Health, internalKey } from "./common/server";
import { ConnectionController } from "./connection/connection.controller";
import { EfacturaConnection } from "./connection/connection.entity";
import { ConnectionService } from "./connection/connection.service";
import { InvoicesController } from "./invoices/invoices.controller";
import { EfacturaInvoice } from "./invoices/invoice.entity";
import { InvoicesService } from "./invoices/invoices.service";

try {
  process.loadEnvFile(".env");
} catch {}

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
      // Sincronizează doar tabelele proprii (efactura_settings, efactura_invoices). Alte tabele nu sunt atinse.
      entities: [EfacturaConnection, EfacturaInvoice],
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature([EfacturaConnection, EfacturaInvoice]),
  ],
  controllers: [Health, ConnectionController, InvoicesController],
  providers: [ConnectionService, InvoicesService],
})
class EfacturaModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  assertSecretKey();
  const key = internalKey();
  const app = await NestFactory.create(EfacturaModule);
  app.enableShutdownHooks();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  // Serviciul e accesibil doar prin API Gateway, care trimite cheia internă.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.header("x-internal-key") !== key) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  const port = Number(process.env.EFACTURA_PORT || 4318);
  await app.listen(port, "127.0.0.1");
  console.log(`EfacturaModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
