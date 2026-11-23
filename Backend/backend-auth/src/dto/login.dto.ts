import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsString({ message: "Câmp invalid: E-mail" })
  @IsNotEmpty({ message: "Câmp invalid: E-mail" })
  @MaxLength(254, { message: "Câmp invalid: E-mail" })
  email!: string;

  @IsString()
  password!: string;
}