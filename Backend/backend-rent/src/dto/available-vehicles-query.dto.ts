import { IsOptional, IsString, Matches } from "class-validator";
import { ListVehiclesQueryDto } from "./list-vehicles-query.dto";

export class AvailableVehiclesQueryDto extends ListVehiclesQueryDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  /** Orele exacte (implicit 09:00). Contează la închirierile pe ore și la predările în aceeași zi. */
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  fromTime?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  toTime?: string;
}
