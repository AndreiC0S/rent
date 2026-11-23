import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";
import { User } from "./user.entity";

@Entity("sessions")
export class Session {
  @PrimaryColumn({ type: "char", length: 64, charset: "ascii" })
  token!: string;

  @Column({ name: "user_id", type: "int", unsigned: true })
  userId!: number;

  @ManyToOne(() => User, (user) => user.sessions, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user?: User;

  @Index()
  @Column({ type: "bigint" })
  expires!: number;
}