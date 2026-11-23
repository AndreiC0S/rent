import { IsOptional, IsString, MaxLength } from "class-validator";

export class CreateTemplateDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;
}
