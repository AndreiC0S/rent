import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from "typeorm";
import { Booking } from "./booking.entity";

@Entity("booking_handovers")
export class BookingHandover {
  @PrimaryColumn({ name: "booking_id", type: "int", unsigned: true })
  bookingId!: number;

  @OneToOne(() => Booking, (booking) => booking.handover, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "booking_id" })
  booking!: Booking;

  @Column({ name: "pickup_utc", type: "datetime", precision: 3, nullable: true })
  pickupUtc!: Date | null;

  @Column({ name: "pickup_km", type: "int", unsigned: true, nullable: true })
  pickupKm!: number | null;

  @Column({ name: "pickup_fuel", type: "tinyint", unsigned: true, nullable: true })
  pickupFuel!: number | null;

  @Column({ name: "pickup_notes", type: "varchar", length: 1000, nullable: true })
  pickupNotes!: string | null;

  @Column({ name: "pickup_location", type: "varchar", length: 200, nullable: true })
  pickupLocation!: string | null;

  @Column({ name: "pickup_damage_points", type: "text", nullable: true })
  pickupDamagePoints!: string | null;

  @Column({ name: "return_utc", type: "datetime", precision: 3, nullable: true })
  returnUtc!: Date | null;

  @Column({ name: "return_km", type: "int", unsigned: true, nullable: true })
  returnKm!: number | null;

  @Column({ name: "fuel_percent", type: "tinyint", unsigned: true, nullable: true })
  fuelPercent!: number | null;

  @Column({ name: "damage_notes", type: "varchar", length: 1000, nullable: true })
  damageNotes!: string | null;

  @Column({ name: "return_location", type: "varchar", length: 200, nullable: true })
  returnLocation!: string | null;

  @Column({ name: "return_damage_points", type: "text", nullable: true })
  returnDamagePoints!: string | null;
}