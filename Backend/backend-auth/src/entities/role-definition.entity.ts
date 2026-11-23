import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { Permission } from "../domain";

@Entity("role_definitions")
export class RoleDefinition {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 48, unique: true })
  code!: string;

  @Column({ type: "varchar", length: 80 })
  label!: string;

  @Column({ type: "simple-json", default: () => "'[]'" })
  permissions!: Permission[];

  @Column({ name: "system_role", type: "boolean", default: false })
  systemRole!: boolean;
}