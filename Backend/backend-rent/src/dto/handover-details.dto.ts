import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { DamagePointDto } from "./damage-point.dto";

/**
 * Datele de la predare / returnare. `km` și `fuel` sunt obligatorii doar la vehicule.
 * La utilaje `km` înseamnă contorul de ore; la apartamente ambele lipsesc.
 */
export class HandoverDetailsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000000)
  km?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  fuel?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/)
  effectiveAt!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DamagePointDto)
  damagePoints?: DamagePointDto[];
}