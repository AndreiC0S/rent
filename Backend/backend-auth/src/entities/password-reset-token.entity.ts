import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity("password_reset_tokens")
export class PasswordResetToken {
  @PrimaryColumn({ type: "char", length: 64, charset: "ascii" })
  token!: string;

  @Column({ name: "user_id", type: "int", unsigned: true })
  userId!: number;

  @Column({ type: "bigint" })
  expires!: number;
}
