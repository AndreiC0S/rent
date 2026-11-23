import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { ClientsService } from "./clients.service";
import { CompanyLookupService } from "./company-lookup";
import { Clients } from "./controller";
import { AnafRateLimit } from "./entities/anaf-rate-limit.entity";
import { ClientBankAccount } from "./entities/client-bank-account.entity";
import { ClientProfile } from "./entities/client-profile.entity";
import { CompanyLookupCache } from "./entities/company-lookup-cache.entity";
import { RentalClient } from "./entities/rental-client.entity";
import { Health, internalKey } from "./server";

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
      ssl:
        process.env.DB_SSL === "true"
          ? { rejectUnauthorized: true }
          : undefined,
      entities: [
        RentalClient,
        ClientProfile,
        ClientBankAccount,
        CompanyLookupCache,
        AnafRateLimit,
      ],
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature([
      RentalClient,
      ClientProfile,
      ClientBankAccount,
      CompanyLookupCache,
      AnafRateLimit,
    ]),
  ],
  controllers: [Health, Clients],
  providers: [ClientsService, CompanyLookupService],
})
class ClientModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(ClientModule);
  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.header("x-internal-key") !== key) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  const port = Number(process.env.CLIENT_PORT || 4313);
  await app.listen(port, "127.0.0.1");
  console.log(`ClientModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});