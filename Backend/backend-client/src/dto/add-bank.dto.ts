import { IsOptional, IsString, Length, MaxLength } from "class-validator";

export class AddBankDto {
  @IsString()
  @MaxLength(64)
  iban!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  bank?: string;

  @IsString()
  @Length(3, 3)
  currency!: string;
}