import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { DocumentTemplate } from "./document-template.entity";
import { DocumentTemplateVersion } from "./document-template-version.entity";

@Entity("generated_contracts")
export class GeneratedContract {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "template_id", type: "int", unsigned: true })
  templateId!: number;

  @Column({ name: "template_version_id", type: "int", unsigned: true })
  templateVersionId!: number;

  @Column({ name: "booking_id", type: "int", unsigned: true, nullable: true })
  bookingId!: number | null;

  @Column({ name: "client_id", type: "int", unsigned: true, nullable: true })
  clientId!: number | null;

  @Column({ name: "vehicle_id", type: "int", unsigned: true, nullable: true })
  vehicleId!: number | null;

  @Column({ type: "varchar", length: 180 })
  label!: string;

  @Column({ name: "storage_key", type: "varchar", length: 80 })
  storageKey!: string;

  @Column({ type: "json" })
  extras!: Record<string, string>;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;

  @ManyToOne(() => DocumentTemplate)
  @JoinColumn({ name: "template_id" })
  template!: DocumentTemplate;

  @ManyToOne(() => DocumentTemplateVersion)
  @JoinColumn({ name: "template_version_id" })
  templateVersion!: DocumentTemplateVersion;
}
