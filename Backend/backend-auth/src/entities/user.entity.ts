import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import type { Permission } from "../domain";
import { Session } from "./session.entity";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 254, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 180 })
  password!: string;

  @Column({ type: "varchar", length: 48, default: "client" })
  role!: string;

  @Column({ type: "simple-json", default: () => "'[]'" })
  extras!: Permission[];

  @Column({ type: "boolean", default: true })
  active!: boolean;

  @OneToMany(() => Session, (session) => session.user)
  sessions?: Session[];
}