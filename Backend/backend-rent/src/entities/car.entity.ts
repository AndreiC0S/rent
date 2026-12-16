import {
  Column,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Booking } from "./booking.entity";
import { CarProfile } from "./car-profile.entity";

@Entity("cars")
export class Car {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 120 })
  make!: string;

  @Column({ type: "varchar", length: 120 })
  model!: string;

  @Column({ type: "varchar", length: 15, unique: true })
  plate!: string;

  @Column({ type: "int", unsigned: true })
  rate!: number;

  @Column({ type: "varchar", length: 16 })
  state!: string;

  @Column({ type: "text" })
  docs!: string;

  @Column({ type: "text", nullable: true })
  images!: string | null;

  @OneToOne(() => CarProfile, (profile) => profile.car)
  profile?: CarProfile;

  @OneToMany(() => Booking, (booking) => booking.car)
  bookings!: Booking[];
}