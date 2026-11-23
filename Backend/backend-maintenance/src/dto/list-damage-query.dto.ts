import { IsIn, IsInt, IsOptional } from "class-validator";

export class ListDamageQueryDto {
  @IsOptional() @IsInt() vehicleId?: number;

  @IsOptional() @IsIn(["open", "resolved"]) status?: string;
}
