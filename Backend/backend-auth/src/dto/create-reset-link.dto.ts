import { IsInt, Min } from "class-validator";

export class CreateResetLinkDto {
  @IsInt()
  @Min(1)
  userId!: number;
}
