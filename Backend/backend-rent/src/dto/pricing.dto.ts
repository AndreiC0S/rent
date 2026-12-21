import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { CURRENCIES, KINDS } from "../kinds";

export class SavePriceRuleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  resourceId?: number | null;

  @IsOptional()
  @IsIn(KINDS)
  kind?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate?: string | null;

  /** 1=luni … 7=duminică. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  daysOfWeek?: number[] | null;

  @IsIn(["fixed", "percent"])
  mode!: "fixed" | "percent";

  /** La „fixed”: prețul pe unitate (în unități monetare, ex. 150.5); la „percent”: procentul (-90…500). */
  @IsNumber()
  value!: number;

  @IsOptional()
  @IsInt()
  @Min(-100)
  @Max(100)
  priority?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SaveDurationDiscountDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  resourceId?: number | null;

  @IsOptional()
  @IsIn(KINDS)
  kind?: string | null;

  @IsInt()
  @Min(2)
  @Max(10000)
  minUnits!: number;

  @IsInt()
  @Min(1)
  @Max(90)
  percent!: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SaveExtraDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsIn(KINDS)
  kind?: string | null;

  @IsNumber()
  @Min(0)
  price!: number;

  @IsIn(CURRENCIES)
  currency!: string;

  @IsIn(["booking", "unit"])
  charge!: "booking" | "unit";

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  vatRate?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  maxQty?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SelectedExtraDto {
  @IsInt()
  @Min(1)
  id!: number;

  @IsInt()
  @Min(1)
  @Max(999)
  qty!: number;
}

/** Parametrii comuni pentru ofertă și rezervare. */
export class QuoteDto {
  @IsInt()
  @Min(1)
  vehicle!: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  pickupTime?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  returnTime?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SelectedExtraDto)
  extras?: SelectedExtraDto[];

  /** Reducere manuală, sumă fixă în valuta resursei. Doar cu `bookings.manage`. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;
}
