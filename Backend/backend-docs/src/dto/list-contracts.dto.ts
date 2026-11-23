import { Type } from "class-transformer";
import { IsInt, IsOptional, Min } from "class-validator";

export class ListContractsDto {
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
}
