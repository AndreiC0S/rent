import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

@Entity("company_settings")
export class CompanySettings {
  @PrimaryColumn({ type: "int", unsigned: true, default: 1 })
  id!: number;

  @Column({ type: "varchar", length: 254, nullable: true })
  name!: string | null;

  @Column({ type: "varchar", length: 16, nullable: true })
  cui!: string | null;

  @Column({ name: "registration_number", type: "varchar", length: 60, nullable: true })
  registrationNumber!: string | null;

  @Column({ type: "varchar", length: 254, nullable: true })
  address!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  representative!: string | null;

  @Column({ name: "updated_by", type: "int", unsigned: true, nullable: true })
  updatedBy!: number | null;

  @UpdateDateColumn({ name: "updated_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  updatedAt!: Date;
}
