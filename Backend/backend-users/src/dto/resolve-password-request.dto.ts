import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class ResolvePasswordRequestDto {
  @IsIn(["approve", "reject"], { message: "Acțiune invalidă." })
  action!: "approve" | "reject";

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(500, { message: "Nota poate avea cel mult 500 de caractere." })
  note?: string;
}
