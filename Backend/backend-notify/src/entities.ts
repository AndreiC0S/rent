import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";

/** Setările nesecrete (un singur rând, id=1). Datele SMTP stau în .env. */
@Entity("notify_settings")
export class NotifySettings {
  @PrimaryColumn({ type: "tinyint", unsigned: true })
  id!: number;

  @Column({ type: "boolean", default: false })
  enabled!: boolean;

  /** Unde merg rezumatele interne (documente care expiră, restanțe). */
  @Column({ name: "admin_email", type: "varchar", length: 254, nullable: true })
  adminEmail!: string | null;

  /** Cu câte ore înainte de preluare / returnare se trimite reamintirea. */
  @Column({ name: "reminder_hours", type: "smallint", unsigned: true, default: 24 })
  reminderHours!: number;

  @Column({ name: "docs_warning_days", type: "smallint", unsigned: true, default: 21 })
  docsWarningDays!: number;

  @Column({ name: "reply_to", type: "varchar", length: 254, nullable: true })
  replyTo!: string | null;
}

/** Șablon de email; `{{variabila}}` se înlocuiește la trimitere. */
@Entity("notify_templates")
export class NotifyTemplate {
  @PrimaryColumn({ type: "varchar", length: 40 })
  code!: string;

  @Column({ type: "varchar", length: 200 })
  subject!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ type: "boolean", default: true })
  enabled!: boolean;
}

/**
 * Coada de emailuri. `dedupe_key` e unic, ca același eveniment să nu fie trimis de două ori
 * (scanările rulează periodic). Stări: pending, sent, failed, logged (fără SMTP), skipped.
 */
@Entity("notify_outbox")
@Index("outbox_status", ["status", "sendAfter"])
export class OutboxMessage {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "dedupe_key", type: "varchar", length: 120, unique: true })
  dedupeKey!: string;

  @Column({ type: "varchar", length: 40 })
  event!: string;

  @Column({ name: "to_email", type: "varchar", length: 254 })
  toEmail!: string;

  @Column({ type: "varchar", length: 250 })
  subject!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ name: "booking_id", type: "int", unsigned: true, nullable: true })
  bookingId!: number | null;

  @Column({ type: "varchar", length: 12, default: "pending" })
  status!: string;

  @Column({ type: "tinyint", unsigned: true, default: 0 })
  attempts!: number;

  @Column({ name: "last_error", type: "varchar", length: 500, nullable: true })
  lastError!: string | null;

  @Column({ name: "send_after", type: "datetime" })
  sendAfter!: Date;

  @Column({ name: "created_at", type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date;

  @Column({ name: "sent_at", type: "datetime", nullable: true })
  sentAt!: Date | null;
}
