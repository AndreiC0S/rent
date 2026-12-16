import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { Documents } from "./controller";
import { DocumentsService } from "./documents.service";
import { DocumentTemplateVersion } from "./entities/document-template-version.entity";
import { DocumentTemplate } from "./entities/document-template.entity";
import { GeneratedContract } from "./entities/generated-contract.entity";
import { Health, internalKey } from "./server";
import { ensureDrive } from "./storage";
import { VehicleImages } from "./vehicle-images.controller";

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
      entities: [DocumentTemplate, DocumentTemplateVersion, GeneratedContract],
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature([
      DocumentTemplate,
      DocumentTemplateVersion,
      GeneratedContract,
    ]),
  ],
  controllers: [Health, Documents, VehicleImages],
  providers: [DocumentsService],
})
class DocsModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  await ensureDrive();
  const key = internalKey();
  const app = await NestFactory.create<NestExpressApplication>(DocsModule, {
    bodyParser: false,
  });
  app.useBodyParser("json", { limit: "2mb" });
  app.useBodyParser("urlencoded", { limit: "2mb", extended: true });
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
  const port = Number(process.env.DOCS_PORT || 4314);
  await app.listen(port, "127.0.0.1");
  console.log(`DocsModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
