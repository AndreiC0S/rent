import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity("vehicle_blocks")
@Index("vehicle_block_period", ["vehicleId", "fromDate", "toDate"])
export class VehicleBlock {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "vehicle_id", type: "int", unsigned: true })
  vehicleId!: number;

  @Column({ name: "from_date", type: "date" })
  fromDate!: string;

  @Column({ name: "to_date", type: "date" })
  toDate!: string;

  @Column({ type: "varchar", length: 200, nullable: true })
  reason!: string | null;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @Column({ name: "created_utc", type: "datetime", precision: 3 })
  createdUtc!: Date;
}
