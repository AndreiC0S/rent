import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class UpdateDamageDto {
  @IsOptional() @IsIn(["minor", "major"]) severity?: string;

  @IsOptional() @IsString() @MaxLength(254) description?: string;

  @IsOptional() @IsInt() @Min(0) @Max(100000000) cost?: number;

  @IsOptional() @IsIn(["open", "resolved"]) status?: string;
}
