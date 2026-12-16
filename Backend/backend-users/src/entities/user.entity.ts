import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { Permission } from "../domain";

/**
 * Tabela `users` aparține acestui serviciu (doar el o sincronizează).
 * backend-auth o citește prin SQL direct la login și `/auth/me`.
 */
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

  @Column({ type: "simple-json" })
  extras!: Permission[];

  @Column({ type: "boolean", default: true })
  active!: boolean;
}