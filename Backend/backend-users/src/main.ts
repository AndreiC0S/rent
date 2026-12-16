import "reflect-metadata";
import { Module, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { NextFunction, Request, Response } from "express";
import { AuditLogService } from "./audit-log.service";
import { Account, Accounts, AuditLogs, Roles } from "./controllers";
import { AuditLog } from "./entities/audit-log.entity";
import { PasswordChangeRequest } from "./entities/password-change-request.entity";
import { RoleDefinition } from "./entities/role-definition.entity";
import { User } from "./entities/user.entity";
import { PasswordRequests } from "./password-requests.controller";
import { PasswordRequestsService } from "./password-requests.service";
import { RolesService } from "./roles.service";
import { Health, internalKey } from "./server";
import { UsersService } from "./users.service";

try {
  process.loadEnvFile(".env");
} catch {}

/**
 * Utilizatori, roluri, permisiuni, cereri de schimbare a parolei și jurnalul de audit.
 * Tabele proprii (sincronizate doar de aici): users, role_definitions,
 * password_change_requests, audit_log.
 */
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
      entities: [User, RoleDefinition, AuditLog, PasswordChangeRequest],
      synchronize: true,
      charset: "utf8mb4",
    }),
    TypeOrmModule.forFeature([User, RoleDefinition, AuditLog, PasswordChangeRequest]),
  ],
  controllers: [Health, Accounts, Roles, Account, AuditLogs, PasswordRequests],
  providers: [UsersService, RolesService, AuditLogService, PasswordRequestsService],
})
class UsersModule {}

async function bootstrap() {
  if (!process.env.DB_DATABASE || !process.env.DB_USERNAME)
    throw new Error("Completează DB_DATABASE și DB_USERNAME în .env.");
  const key = internalKey();
  const app = await NestFactory.create(UsersModule);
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
  const port = Number(process.env.USERS_PORT || 4317);
  await app.listen(port, "127.0.0.1");
  console.log(`UsersModule rulează pe http://127.0.0.1:${port}`);
}

bootstrap().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
