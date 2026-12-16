import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class ListAuditLogDto {
  @IsOptional()
  @IsIn(["user", "role", "company", "booking", "client", "maintenance", "damage", "car"])
  entityType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  entityId?: string;
}
