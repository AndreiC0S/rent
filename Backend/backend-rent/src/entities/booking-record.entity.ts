import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from "typeorm";
import { Booking } from "./booking.entity";

@Entity("booking_records")
export class BookingRecord {
  @PrimaryColumn({ name: "booking_id", type: "int", unsigned: true })
  bookingId!: number;

  @OneToOne(() => Booking, (booking) => booking.record)
  @JoinColumn({ name: "booking_id" })
  booking!: Booking;

  @Column({ name: "client_id", type: "int", unsigned: true })
  clientId!: number;

  @Column({ name: "creator_email", type: "varchar", length: 254 })
  creatorEmail!: string;

  @Column({ name: "created_utc", type: "datetime", precision: 3 })
  createdUtc!: Date;
}