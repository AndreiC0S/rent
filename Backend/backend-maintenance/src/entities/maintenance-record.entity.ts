import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("maintenance_records")
export class MaintenanceRecord {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "vehicle_id", type: "int", unsigned: true })
  vehicleId!: number;

  @Column({ type: "varchar", length: 16 })
  kind!: string;

  @Column({ type: "varchar", length: 254 })
  description!: string;

  @Column({ type: "int", unsigned: true, nullable: true })
  cost!: number | null;

  @Column({ type: "int", unsigned: true, nullable: true })
  odometer!: number | null;

  @Column({ name: "performed_at", type: "date" })
  performedAt!: string;

  @Column({ name: "performed_by", type: "varchar", length: 120, nullable: true })
  performedBy!: string | null;

  @Column({ type: "varchar", length: 16, default: "open" })
  status!: string;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;
}
