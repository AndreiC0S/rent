import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export const DAMAGE_CODES = ["S", "OX", "PC", "GS", "D", "WS", "SW", "DS", "C", "DM"] as const;

export class DamagePointDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  x!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  y!: number;

  @IsIn(DAMAGE_CODES)
  code!: (typeof DAMAGE_CODES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
