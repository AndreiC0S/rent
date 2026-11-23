import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class CreateDamageDto {
  @IsInt() vehicleId!: number;

  @IsOptional() @IsInt() bookingId?: number;

  @IsOptional() @IsIn(["minor", "major"]) severity?: string;

  @IsString() @MaxLength(254) description!: string;

  @IsOptional() @IsInt() @Min(0) @Max(100000000) cost?: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/) reportedAt!: string;
}
