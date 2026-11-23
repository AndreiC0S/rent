import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { Maintenance } from "./controller";
import { DamageReport } from "./entities/damage-report.entity";
import { MaintenanceRecord } from "./entities/maintenance-record.entity";
import { MaintenanceService } from "./maintenance.service";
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
      entities: [MaintenanceRecord, DamageReport],
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature([MaintenanceRecord, DamageReport]),
  ],
  controllers: [Health, Maintenance],
  providers: [MaintenanceService],
})
class MaintenanceModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(MaintenanceModule);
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
  const port = Number(process.env.MAINTENANCE_PORT || 4316);
  await app.listen(port, "127.0.0.1");
  console.log(`MaintenanceModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
