import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Matches, Min } from "class-validator";
import { KINDS } from "../kinds";

export class CalendarQueryDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  /** Exclusiv. Maximum 93 de zile. */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsOptional()
  @IsIn(KINDS)
  kind?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  locationId?: number;
}

/** Mută o rezervare confirmată pe alt interval și/sau altă resursă. Prețul se recalculează. */
export class RescheduleBookingDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  vehicle?: number;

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

  /** true = doar calculează noul preț, fără să salveze. */
  @IsOptional()
  dryRun?: boolean;
}
