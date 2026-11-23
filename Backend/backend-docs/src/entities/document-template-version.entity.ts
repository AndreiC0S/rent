import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { DocumentTemplate } from "./document-template.entity";

@Entity("document_template_versions")
@Unique("template_version", ["templateId", "version"])
export class DocumentTemplateVersion {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "template_id", type: "int", unsigned: true })
  templateId!: number;

  @Column({ type: "int", unsigned: true })
  version!: number;

  @Column({
    name: "storage_key",
    type: "varchar",
    length: 80,
    nullable: true,
  })
  storageKey!: string | null;

  @Column({
    name: "original_name",
    type: "varchar",
    length: 255,
    nullable: true,
  })
  originalName!: string | null;

  @Column({ name: "content_html", type: "longtext", nullable: true })
  contentHtml!: string | null;

  @Column({ type: "json" })
  variables!: string[];

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @CreateDateColumn({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;

  @ManyToOne(() => DocumentTemplate, (template) => template.versions, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "template_id" })
  template!: DocumentTemplate;
}
