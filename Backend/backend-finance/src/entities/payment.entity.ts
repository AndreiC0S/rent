import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { CREATED_AT_COLUMN } from "./timestamp-columns";

/**
 * O mișcare de bani legată (de obicei) de o rezervare.
 * - payment: încasare (avans, rest, integral)
 * - refund: restituire către client
 * - deposit_hold: garanție încasată / blocată
 * - deposit_release: garanție restituită
 * - deposit_retain: garanție reținută (devine venit: daune, penalități)
 * Sumele sunt în subunități. Se păstrează suma în valuta plății, în RON și în valuta rezervării,
 * cu cursul folosit, ca rapoartele să nu se schimbe când se schimbă cursul.
 */
@Entity("payments")
@Index("payment_booking", ["bookingId"])
@Index("payment_date", ["paidAt"])
export class Payment {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "booking_id", type: "int", unsigned: true, nullable: true })
  bookingId!: number | null;

  @Column({ name: "client_id", type: "int", unsigned: true, nullable: true })
  clientId!: number | null;

  @Column({ type: "varchar", length: 16 })
  kind!: string;

  /** cash, card, transfer, online, other */
  @Column({ type: "varchar", length: 16 })
  method!: string;

  @Column({ type: "bigint", unsigned: true })
  amount!: string;

  @Column({ type: "char", length: 3 })
  currency!: string;

  /** Cursul RON al valutei plății (1 pentru RON). */
  @Column({ name: "rate_to_ron", type: "decimal", precision: 12, scale: 6 })
  rateToRon!: string;

  @Column({ name: "amount_ron", type: "bigint", unsigned: true })
  amountRon!: string;

  @Column({ name: "booking_currency", type: "char", length: 3, nullable: true })
  bookingCurrency!: string | null;

  @Column({ name: "amount_booking", type: "bigint", unsigned: true, nullable: true })
  amountBooking!: string | null;

  @Column({ name: "paid_at", type: "datetime" })
  paidAt!: Date;

  @Column({ type: "varchar", length: 120, nullable: true })
  reference!: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  notes!: string | null;

  @Column({ name: "created_by", type: "int", unsigned: true })
  createdBy!: number;

  @Column(CREATED_AT_COLUMN)
  createdAt!: Date;

  @Column({ name: "voided_at", type: "datetime", nullable: true })
  voidedAt!: Date | null;

  @Column({ name: "void_reason", type: "varchar", length: 300, nullable: true })
  voidReason!: string | null;
}
