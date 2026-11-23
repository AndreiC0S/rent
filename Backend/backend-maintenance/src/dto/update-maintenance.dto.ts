import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class UpdateMaintenanceDto {
  @IsOptional() @IsIn(["service", "repair", "other"]) kind?: string;

  @IsOptional() @IsString() @MaxLength(254) description?: string;

  @IsOptional() @IsInt() @Min(0) @Max(100000000) cost?: number;

  @IsOptional() @IsInt() @Min(0) @Max(5000000) odometer?: number;

  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) performedAt?: string;

  @IsOptional() @IsString() @MaxLength(120) performedBy?: string;

  @IsOptional() @IsIn(["open", "done"]) status?: string;
}
