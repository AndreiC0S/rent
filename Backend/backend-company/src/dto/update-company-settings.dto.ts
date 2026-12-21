import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { RESOURCE_KINDS } from "../domain";

export class UpdateCompanySettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(254)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  cui?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  registrationNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  representative?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: "Alege cel puțin un tip de resursă." })
  @ArrayMaxSize(RESOURCE_KINDS.length)
  @ArrayUnique()
  @IsIn(RESOURCE_KINDS, { each: true })
  enabledKinds?: string[];

  @IsOptional()
  @IsBoolean()
  efacturaEnabled?: boolean;
}
