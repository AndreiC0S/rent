import { Type } from "class-transformer";
import {
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { CarDocsDto } from "./car-docs.dto";

export class SaveCarDto {
  @IsString()
  @MaxLength(120)
  make!: string;

  @IsString()
  @MaxLength(120)
  model!: string;

  @IsString()
  @MaxLength(15)
  plate!: string;

  @IsNumber()
  rate!: number;

  @IsIn(["ready", "service", "inspection"])
  state!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CarDocsDto)
  docs?: CarDocsDto;

  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}