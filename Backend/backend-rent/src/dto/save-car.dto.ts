import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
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

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @Matches(/^[a-f0-9]{32}\.(jpg|png|webp)$/, { each: true })
  images?: string[];
}