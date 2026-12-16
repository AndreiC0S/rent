import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class UpdateOwnPasswordRequestDto {
  @IsIn(["cancel", "complete"], { message: "Acțiune invalidă." })
  action!: "cancel" | "complete";

  /** Parola nouă; obligatorie pentru `complete`. */
  @IsOptional()
  @IsString()
  @MinLength(8, { message: "Alege o parolă între 8 și 128 de caractere." })
  @MaxLength(128, { message: "Alege o parolă între 8 și 128 de caractere." })
  password?: string;
}
