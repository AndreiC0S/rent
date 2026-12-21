import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { CURRENCIES, KINDS, RATE_UNITS, STATES } from "../kinds";

/** Salvarea unei resurse (vehicul, apartament, utilaj). La /rent/cars, `kind` lipsește și înseamnă vehicul. */
export class SaveResourceDto {
  @IsOptional()
  @IsIn(KINDS)
  kind?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  make?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  plate?: string;

  @IsNumber()
  rate!: number;

  @IsOptional()
  @IsIn(RATE_UNITS)
  rateUnit?: string;

  @IsOptional()
  @IsIn(CURRENCIES)
  currency?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  vatRate?: number;

  @IsOptional()
  @IsBoolean()
  pricesIncludeVat?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  locationId?: number | null;

  @IsIn(STATES)
  state!: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /** Datele de expirare ale documentelor; cheile permise depind de tip (KIND_DOCS). */
  @IsOptional()
  @IsObject()
  docs?: Record<string, string | null>;

  /** Fișa tehnică a vehiculului (car_profiles). */
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;

  /** Câmpurile specifice apartamentelor / utilajelor. */
  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @Matches(/^[a-f0-9]{32}\.(jpg|png|webp)$/, { each: true })
  images?: string[];
}

export class ResourceStateDto {
  @IsIn(STATES)
  state!: string;
}
