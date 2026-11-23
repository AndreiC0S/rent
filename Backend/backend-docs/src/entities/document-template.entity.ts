import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { DocumentTemplateVersion } from "./document-template-version.entity";
import { CREATED_AT_COLUMN, UPDATED_AT_COLUMN } from "./timestamp-columns";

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

  @CreateDateColumn(CREATED_AT_COLUMN)
  createdAt!: Date;

  @UpdateDateColumn(UPDATED_AT_COLUMN)
  updatedAt!: Date;

  @OneToMany(() => DocumentTemplateVersion, (version) => version.template)
  versions!: DocumentTemplateVersion[];
}
