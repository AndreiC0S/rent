import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpdateUserDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: "Câmp invalid: E-mail" })
  @MaxLength(254, { message: "Câmp invalid: E-mail" })
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, {
    message: "Adresă de e-mail invalidă.",
  })
  email?: string;

  @IsString()
  role!: string;

  @IsArray()
  @IsString({ each: true })
  extras!: string[];

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(8, {
    message: "Alege o parolă între 8 și 128 de caractere.",
  })
  @MaxLength(128, {
    message: "Alege o parolă între 8 și 128 de caractere.",
  })
  password?: string;
}