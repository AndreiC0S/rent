import { Transform } from "class-transformer";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CreatePasswordRequestDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Motivul este obligatoriu." })
  @MinLength(5, { message: "Descrie motivul în cel puțin 5 caractere." })
  @MaxLength(500, { message: "Motivul poate avea cel mult 500 de caractere." })
  reason!: string;
}
