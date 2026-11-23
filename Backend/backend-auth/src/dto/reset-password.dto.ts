import { IsString, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsString()
  @MaxLength(128)
  token!: string;

  @IsString()
  @MinLength(8, { message: "Alege o parolă între 8 și 128 de caractere." })
  @MaxLength(128, { message: "Alege o parolă între 8 și 128 de caractere." })
  password!: string;
}
