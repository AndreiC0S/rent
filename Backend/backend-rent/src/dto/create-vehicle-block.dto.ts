import { IsInt, IsOptional, IsString, Matches, MaxLength, Min } from "class-validator";

export class CreateVehicleBlockDto {
  @IsInt()
  @Min(1)
  vehicleId!: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
