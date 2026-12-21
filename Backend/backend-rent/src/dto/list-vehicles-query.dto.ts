import { Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { KINDS } from "../kinds";

export class ListVehiclesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  /** Filtrează după tip. La /rent/cars implicit „vehicle”. */
  @IsOptional()
  @IsIn(KINDS)
  kind?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  locationId?: number;

  /** Implicit se listează doar resursele active. */
  @IsOptional()
  @Transform(({ obj, key }) => obj[key] === true || obj[key] === "true" || obj[key] === "1")
  @IsBoolean()
  includeInactive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  body?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  fuel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  transmission?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  drive?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  rateMax?: number;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  state?: string;
}
