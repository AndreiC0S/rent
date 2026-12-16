import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { Rent } from "./controller";
import { BookingHandover } from "./entities/booking-handover.entity";
import { BookingRecord } from "./entities/booking-record.entity";
import { Booking } from "./entities/booking.entity";
import { CarProfile } from "./entities/car-profile.entity";
import { Car } from "./entities/car.entity";
import { VehicleBlock } from "./entities/vehicle-block.entity";
import { RentService } from "./rent.service";
import { Health, internalKey } from "./server";

try {
  process.loadEnvFile(".env");
} catch {}

const rentEntities = [
  Car,
  CarProfile,
  Booking,
  BookingRecord,
  BookingHandover,
  VehicleBlock,
];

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
      entities: rentEntities,
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature(rentEntities),
  ],
  controllers: [Health, Rent],
  providers: [RentService],
})
class RentModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(RentModule);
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
  const port = Number(process.env.RENT_PORT || 4312);
  await app.listen(port, "127.0.0.1");
  console.log(`RentModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});