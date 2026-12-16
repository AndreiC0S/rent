import { Type } from "class-transformer";
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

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