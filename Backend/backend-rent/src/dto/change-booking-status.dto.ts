import { Type } from "class-transformer";
import {
  IsIn,
  IsOptional,
  ValidateNested,
} from "class-validator";
import { HandoverDetailsDto } from "./handover-details.dto";

export class ChangeBookingStatusDto {
  @IsIn(["cancelled", "active", "returned", "no_show", "completed"])
  status!: "cancelled" | "active" | "returned" | "no_show" | "completed";

  @IsOptional()
  @ValidateNested()
  @Type(() => HandoverDetailsDto)
  pickupDetails?: HandoverDetailsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => HandoverDetailsDto)
  returnDetails?: HandoverDetailsDto;
}