import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { CREATED_AT_COLUMN } from "./timestamp-columns";

export type PasswordRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "completed"
  | "expired";

/** Cerere prin care un utilizator solicită permisiunea de a-și schimba parola. */
@Entity("password_change_requests")
export class PasswordChangeRequest {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Index()
  @Column({ name: "user_id", type: "int", unsigned: true })
  userId!: number;

  @Column({ type: "varchar", length: 500 })
  reason!: string;

  @Index()
  @Column({ type: "varchar", length: 16, default: "pending" })
  status!: PasswordRequestStatus;

  @CreateDateColumn(CREATED_AT_COLUMN)
  createdAt!: Date;

  @Column({ name: "resolved_at", type: "datetime", precision: 3, nullable: true })
  resolvedAt!: Date | null;

  @Column({ name: "resolved_by_id", type: "int", unsigned: true, nullable: true })
  resolvedById!: number | null;

  @Column({ name: "resolved_by_email", type: "varchar", length: 254, nullable: true })
  resolvedByEmail!: string | null;

  @Column({ name: "resolver_note", type: "varchar", length: 500, nullable: true })
  resolverNote!: string | null;

  /** Până când (ms epoch) poate utilizatorul seta parola după aprobare. */
  @Column({ name: "approved_until", type: "bigint", nullable: true })
  approvedUntil!: number | null;
}
