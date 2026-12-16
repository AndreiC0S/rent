import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
  CreateDateColumn,
} from "typeorm";
import { CREATED_AT_COLUMN } from "./timestamp-columns";

@Entity("sessions")
export class Session {
  @PrimaryColumn({ type: "char", length: 64, charset: "ascii" })
  token!: string;

  @Index()
  @Column({ name: "user_id", type: "int", unsigned: true })
  userId!: number;

  @Index()
  @Column({ type: "bigint" })
  expires!: number;

  @CreateDateColumn(CREATED_AT_COLUMN)
  createdAt!: Date;

  @Column({ name: "user_agent", type: "varchar", length: 255, nullable: true })
  userAgent!: string | null;
}