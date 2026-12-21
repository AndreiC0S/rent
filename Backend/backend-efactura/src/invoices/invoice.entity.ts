import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { CREATED_AT_COLUMN } from "../common/timestamp-columns";
import type { AnafEnvironment } from "../connection/connection.entity";

export type InvoiceDirection = "received" | "sent";

/** O factură descărcată din SPV. Facturile din mediul de test și din producție nu se amestecă. */
@Entity("efactura_invoices")
@Index("uq_efactura_invoice_message", ["environment", "anafMessageId"], { unique: true })
@Index("idx_efactura_invoice_issue", ["environment", "direction", "issueDate"])
export class EfacturaInvoice {
  @PrimaryGeneratedColumn({ type: "int", unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 8 })
  environment!: AnafEnvironment;

  /** `id` din listaMesajeFactura (folosit la descărcare). */
  @Column({ name: "anaf_message_id", type: "varchar", length: 32 })
  anafMessageId!: string;

  /** `id_solicitare` = indexul de încărcare al facturii în SPV. */
  @Column({ name: "anaf_upload_id", type: "varchar", length: 32, nullable: true })
  anafUploadId!: string | null;

  @Column({ type: "varchar", length: 8 })
  direction!: InvoiceDirection;

  @Column({ name: "message_date", type: "datetime", precision: 3, nullable: true })
  messageDate!: Date | null;

  /** "invoice" (UBL Invoice) sau "credit_note" (UBL CreditNote). */
  @Column({ name: "document_type", type: "varchar", length: 16, default: "invoice" })
  documentType!: "invoice" | "credit_note";

  @Column({ type: "varchar", length: 120, nullable: true })
  number!: string | null;

  @Column({ name: "issue_date", type: "date", nullable: true })
  issueDate!: string | null;

  @Column({ name: "due_date", type: "date", nullable: true })
  dueDate!: string | null;

  @Column({ name: "supplier_name", type: "varchar", length: 254, nullable: true })
  supplierName!: string | null;

  @Column({ name: "supplier_cif", type: "varchar", length: 32, nullable: true })
  supplierCif!: string | null;

  @Column({ name: "customer_name", type: "varchar", length: 254, nullable: true })
  customerName!: string | null;

  @Column({ name: "customer_cif", type: "varchar", length: 32, nullable: true })
  customerCif!: string | null;

  @Column({ type: "varchar", length: 3, nullable: true })
  currency!: string | null;

  @Column({ name: "total_without_vat", type: "decimal", precision: 15, scale: 2, nullable: true })
  totalWithoutVat!: string | null;

  @Column({ name: "vat_amount", type: "decimal", precision: 15, scale: 2, nullable: true })
  vatAmount!: string | null;

  @Column({ name: "total_amount", type: "decimal", precision: 15, scale: 2, nullable: true })
  totalAmount!: string | null;

  /** XML-ul UBL al facturii, exact cum a fost descărcat din SPV (fără semnătură). */
  @Column({ type: "mediumtext", select: false })
  xml!: string;

  @CreateDateColumn(CREATED_AT_COLUMN)
  createdAt!: Date;
}
