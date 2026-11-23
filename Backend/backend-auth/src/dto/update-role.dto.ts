import { Transform } from "class-transformer";
import { IsArray, IsNotEmpty, IsString, MaxLength } from "class-validator";

export class UpdateRoleDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Câmp invalid: Denumire rol" })
  @IsNotEmpty({ message: "Câmp invalid: Denumire rol" })
  @MaxLength(80, { message: "Câmp invalid: Denumire rol" })
  label!: string;

  @IsArray()
  @IsString({ each: true })
  permissions!: string[];
}