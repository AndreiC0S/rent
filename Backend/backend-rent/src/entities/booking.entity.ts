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

  @Column({ type: "bigint", unsigned: true })
  total!: string;

  @Column({ type: "varchar", length: 16, default: "confirmed" })
  status!: string;

  @OneToOne(() => BookingRecord, (record) => record.booking)
  record?: BookingRecord;

  @OneToOne(() => BookingHandover, (handover) => handover.booking)
  handover?: BookingHandover;
}