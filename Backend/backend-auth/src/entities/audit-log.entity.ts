import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";
import { CREATED_AT_COLUMN } from "./timestamp-columns";

@Entity("audit_log")
export class AuditLog {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "actor_id", type: "int", unsigned: true, nullable: true })
  actorId!: number | null;

  @Column({ name: "actor_email", type: "varchar", length: 254, nullable: true })
  actorEmail!: string | null;

  @Column({ type: "varchar", length: 60 })
  action!: string;

  @Column({ name: "entity_type", type: "varchar", length: 60 })
  entityType!: string;

  @Column({ name: "entity_id", type: "varchar", length: 60, nullable: true })
  entityId!: string | null;

  @Column({ type: "json", nullable: true })
  details!: Record<string, unknown> | null;

  @CreateDateColumn(CREATED_AT_COLUMN)
  createdAt!: Date;
}
