import { Type } from "class-transformer";
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

export class GenerateContractDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  templateId!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  vehicleId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  label?: string;

  @IsOptional()
  @IsObject()
  extras?: Record<string, string | number>;
}
