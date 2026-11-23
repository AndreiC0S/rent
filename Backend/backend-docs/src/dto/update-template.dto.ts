import { IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateTemplateDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;
}
