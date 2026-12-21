import { IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from "class-validator";
import { QuoteDto } from "./pricing.dto";

export class CreateBookingDto extends QuoteDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @IsObject()
  customer?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
