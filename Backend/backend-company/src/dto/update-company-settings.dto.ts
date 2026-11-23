import { IsOptional, IsString, MaxLength } from "class-validator";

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
}
