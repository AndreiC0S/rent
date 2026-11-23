import {
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from "typeorm";
import { Car } from "./car.entity";

@Entity("car_profiles")
@Index("profile_body", ["body"])
@Index("profile_fuel", ["fuel"])
@Index("profile_transmission", ["transmission"])
@Index("profile_year", ["year"])
export class CarProfile {
  @PrimaryColumn({ name: "vehicle", type: "int", unsigned: true })
  vehicleId!: number;

  @OneToOne(() => Car, (car) => car.profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "vehicle" })
  car!: Car;

  @Column({ type: "char", length: 17, nullable: true })
  vin!: string | null;

  @Column({ type: "smallint", unsigned: true, nullable: true })
  year!: number | null;

  @Column({ name: "first_registration", type: "date", nullable: true })
  firstRegistration!: string | null;

  @Column({
    name: "registration_certificate",
    type: "varchar",
    length: 120,
    nullable: true,
  })
  registrationCertificate!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  civ!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  trim!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  color!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  body!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  fuel!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  transmission!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  drive!: string | null;

  @Column({ type: "smallint", unsigned: true, nullable: true })
  displacement!: number | null;

  @Column({ type: "smallint", unsigned: true, nullable: true })
  power!: number | null;

  @Column({ type: "tinyint", unsigned: true, nullable: true })
  seats!: number | null;

  @Column({ type: "tinyint", unsigned: true, nullable: true })
  doors!: number | null;

  @Column({ type: "int", unsigned: true, nullable: true })
  mileage!: number | null;

  @Column({ type: "varchar", length: 1000, nullable: true })
  equipment!: string | null;
}