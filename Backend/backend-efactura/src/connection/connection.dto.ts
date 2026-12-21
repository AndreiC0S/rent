import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";
import { ANAF_ENVIRONMENTS, type AnafEnvironment } from "./connection.entity";

export class UpdateSettingsDto {
  @IsOptional()
  @IsIn(ANAF_ENVIRONMENTS, { message: "Mediul trebuie să fie test sau prod." })
  environment?: AnafEnvironment;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  /** Gol = păstrează secretul salvat. */
  @IsOptional()
  @IsString()
  @MaxLength(256)
  clientSecret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Matches(/^(https:\/\/\S+)?$/, { message: "Redirect URI trebuie să fie o adresă https (ANAF nu acceptă http)." })
  redirectUri?: string;

  @IsOptional()
  @IsString()
  @Matches(/^((RO)?\d{2,10})?$/i, { message: "CIF invalid." })
  cif?: string;
}

export class ConnectDto {
  /** Originea aplicației (de ex. https://app.exemplu.ro), unde se întoarce browserul după ANAF. */
  @IsString()
  @MaxLength(255)
  @Matches(/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i, { message: "returnOrigin trebuie să fie o origine http(s)." })
  returnOrigin!: string;
}

export class ImportTokenDto {
  /** Refresh token emis de ANAF pentru aceeași aplicație (același Client ID), de ex. din POSTMAN. */
  @IsString()
  @MinLength(20)
  @MaxLength(8192)
  refreshToken!: string;
}
