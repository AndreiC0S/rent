import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";
import { UPDATED_AT_COLUMN } from "./timestamp-columns";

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

  /** Tipurile de resurse cu care lucrează firma (CSV: vehicle,apartment,equipment). */
  @Column({ name: "enabled_kinds", type: "varchar", length: 64, default: "vehicle" })
  enabledKinds!: string;

  /** Modulul RO e-Factura (conexiune ANAF + facturi SPV) e folosit de firmă. */
  @Column({ name: "efactura_enabled", type: "boolean", default: true })
  efacturaEnabled!: boolean;

  @Column({ name: "updated_by", type: "int", unsigned: true, nullable: true })
  updatedBy!: number | null;

  @UpdateDateColumn(UPDATED_AT_COLUMN)
  updatedAt!: Date;
}
