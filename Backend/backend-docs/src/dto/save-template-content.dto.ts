import { IsString, MaxLength, MinLength } from "class-validator";

export class SaveTemplateContentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500_000)
  contentHtml!: string;
}
