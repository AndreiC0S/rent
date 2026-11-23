import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";

export class HandoverDetailsDto {
  @IsInt()
  @Min(0)
  @Max(5000000)
  km!: number;

  @IsInt()
  @Min(0)
  @Max(100)
  fuel!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/)
  effectiveAt!: string;
}