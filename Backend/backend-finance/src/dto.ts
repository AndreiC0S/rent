import { Type } from "class-transformer";
import {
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
} from "class-validator";
import { CURRENCIES, PAYMENT_KINDS, PAYMENT_METHODS } from "./domain";

export class CreatePaymentDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  bookingId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsIn(PAYMENT_KINDS)
  kind!: (typeof PAYMENT_KINDS)[number];

  @IsIn(PAYMENT_METHODS)
  method!: (typeof PAYMENT_METHODS)[number];

  /** În unități monetare (ex. 150.50). */
  @IsNumber()
  @Min(0.01)
  @Max(100000000)
  amount!: number;

  @IsIn(CURRENCIES)
  currency!: string;

  /** Implicit acum. Format „YYYY-MM-DDTHH:MM”. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/)
  paidAt?: string;

  /** Curs manual (lei pentru o unitate din valuta plății). Implicit cursul BNR. */
  @IsOptional()
  @IsNumber()
  @Min(0.0001)
  @Max(1000)
  rateToRon?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class VoidPaymentDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class ListPaymentsQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  method?: string;

  @IsOptional()
  @IsIn(PAYMENT_KINDS)
  kind?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}

export class ManualRateDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @IsIn(CURRENCIES)
  currency!: string;

  @IsNumber()
  rate!: number;
}

export class PeriodQueryDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  /** Exclusiv. */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  kind?: string;
}
