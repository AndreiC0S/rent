import { Type } from "class-transformer";
import { IsInt, IsOptional, Min } from "class-validator";

export class ListVehicleBlocksQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  vehicleId?: number;
}
