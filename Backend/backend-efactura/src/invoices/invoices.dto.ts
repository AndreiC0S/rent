import { Type } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { COUNTY_CODES } from "./test-invoice";

export class SyncDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  days!: number;
}

export class ListInvoicesQueryDto {
  @IsOptional()
  @IsIn(["received", "sent"])
  direction?: "received" | "sent";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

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
}

export class TestInvoiceDto {
  @IsIn(COUNTY_CODES, { message: "Alege județul." })
  county!: string;

  @IsString()
  @MaxLength(100)
  city!: string;

  @IsString()
  @MaxLength(150)
  street!: string;

  @IsBoolean()
  vatPayer!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000)
  price!: number;
}
