import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("damage_reports")
export class DamageReport {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "vehicle_id", type: "int", unsigned: true })
  vehicleId!: number;

  @Column({ name: "booking_id", type: "int", unsigned: true, nullable: true })
  bookingId!: number | null;

  @Column({ type: "varchar", length: 16, default: "minor" })
  severity!: string;

  @Column({ type: "varchar", length: 254 })
  description!: string;

  @Column({ type: "int", unsigned: true, nullable: true })
  cost!: number | null;

  @Column({ name: "reported_at", type: "date" })
  reportedAt!: string;

  @Column({ type: "varchar", length: 16, default: "open" })
  status!: string;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;

  @Column({ name: "resolved_at", type: "datetime", precision: 3, nullable: true })
  resolvedAt!: Date | null;
}
