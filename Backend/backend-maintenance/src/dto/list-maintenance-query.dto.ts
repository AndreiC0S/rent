import { IsIn, IsInt, IsOptional } from "class-validator";

export class ListMaintenanceQueryDto {
  @IsOptional() @IsInt() vehicleId?: number;

  @IsOptional() @IsIn(["open", "done"]) status?: string;
}
