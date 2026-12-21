import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { BookingHandover } from "./booking-handover.entity";
import { BookingRecord } from "./booking-record.entity";
import { Car } from "./car.entity";

@Entity("bookings")
@Index("booking_period", ["vehicleId", "start", "finish", "status"])
@Index("owner", ["owner"])
@Index("booking_moment", ["vehicleId", "startAt", "endAt", "status"])
export class Booking {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "vehicle", type: "int", unsigned: true })
  vehicleId!: number;

  @ManyToOne(() => Car, (car) => car.bookings)
  @JoinColumn({ name: "vehicle" })
  car!: Car;

  @Column({ type: "int", unsigned: true })
  owner!: number;

  @Column({ type: "varchar", length: 254 })
  customer!: string;

  @Column({ type: "date" })
  start!: string;

  @Column({ type: "date" })
  finish!: string;

  @Column({
    name: "pickup_time",
    type: "time",
    default: () => "'09:00:00'",
  })
  pickupTime!: string;

  @Column({
    name: "return_time",
    type: "time",
    default: () => "'09:00:00'",
  })
  returnTime!: string;

  /** Începutul și sfârșitul exact (ora locală București). `start`/`finish` rămân data calendaristică, pentru celelalte servicii. */
  @Column({ name: "start_at", type: "datetime", nullable: true })
  startAt!: string | null;

  @Column({ name: "end_at", type: "datetime", nullable: true })
  endAt!: string | null;

  /** Totalul în subunități ale valutei rezervării. */
  @Column({ type: "bigint", unsigned: true })
  total!: string;

  @Column({ type: "char", length: 3, default: "RON" })
  currency!: string;

  @Column({ name: "rate_unit", type: "varchar", length: 8, default: "day" })
  rateUnit!: string;

  @Column({ type: "int", unsigned: true, default: 1 })
  units!: number;

  /** Defalcarea prețului (subunități). `total` rămâne suma de plată, cu TVA. */
  @Column({ name: "rent_total", type: "bigint", unsigned: true, nullable: true })
  rentTotal!: string | null;

  @Column({ name: "extras_total", type: "bigint", unsigned: true, default: 0 })
  extrasTotal!: string;

  @Column({ name: "discount_total", type: "bigint", unsigned: true, default: 0 })
  discountTotal!: string;

  @Column({ name: "vat_total", type: "bigint", unsigned: true, default: 0 })
  vatTotal!: string;

  /** Liniile ofertei (JSON), pentru contract și facturare. */
  @Column({ name: "price_lines", type: "text", nullable: true })
  priceLines!: string | null;

  @Column({ type: "varchar", length: 1000, nullable: true })
  notes!: string | null;

  @Column({ type: "varchar", length: 16, default: "confirmed" })
  status!: string;

  @OneToOne(() => BookingRecord, (record) => record.booking)
  record?: BookingRecord;

  @OneToOne(() => BookingHandover, (handover) => handover.booking)
  handover?: BookingHandover;
}