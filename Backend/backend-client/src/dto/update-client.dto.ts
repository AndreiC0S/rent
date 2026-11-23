import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateClientDto {
  @IsOptional()
  @IsEnum(["individual", "company"])
  kind?: "individual" | "company";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  surname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  givenName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  identifier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  county?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  street?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;
}