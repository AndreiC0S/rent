import { Type } from "class-transformer";
import {
  IsIn,
  IsOptional,
  ValidateNested,
} from "class-validator";
import { HandoverDetailsDto } from "./handover-details.dto";

export class ChangeBookingStatusDto {
  @IsIn(["cancelled", "active", "returned"])
  status!: "cancelled" | "active" | "returned";

  @IsOptional()
  @ValidateNested()
  @Type(() => HandoverDetailsDto)
  pickupDetails?: HandoverDetailsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => HandoverDetailsDto)
  returnDetails?: HandoverDetailsDto;
}