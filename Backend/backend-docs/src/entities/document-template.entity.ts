import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { DocumentTemplateVersion } from "./document-template-version.entity";

@Entity("document_templates")
export class DocumentTemplate {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 120 })
  label!: string;

  @Column({
    name: "active_version_id",
    type: "int",
    unsigned: true,
    nullable: true,
  })
  activeVersionId!: number | null;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  updatedAt!: Date;

  @OneToMany(() => DocumentTemplateVersion, (version) => version.template)
  versions!: DocumentTemplateVersion[];
}
