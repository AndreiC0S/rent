import {
  Column,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Booking } from "./booking.entity";
import { CarProfile } from "./car-profile.entity";

/**
 * O resursă închiriabilă: vehicul, apartament sau utilaj. Tabela fizică rămâne `cars`, pentru că
 * backend-docs, backend-maintenance și backend-client o citesc direct după ID.
 * Atenție la `synchronize`: lungimile și tipurile coloanelor vechi nu se schimbă (TypeORM le-ar recrea, cu pierdere de date).
 */
@Entity("cars")
@Index("resource_kind", ["kind"])
export class Car {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 16, default: "vehicle" })
  kind!: string;

  /** Numele afișat. La vehicule e „Marcă Model” dacă nu e completat altceva. */
  @Column({ type: "varchar", length: 160, nullable: true })
  name!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  make!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  model!: string | null;

  /** Doar la vehicule. NULL e permis de mai multe ori în indexul unic. */
  @Column({ type: "varchar", length: 15, unique: true, nullable: true })
  plate!: string | null;

  /** Tariful de bază, în subunități (bani/cenți) ale valutei resursei, pe `rate_unit`. */
  @Column({ type: "int", unsigned: true })
  rate!: number;

  @Column({ name: "rate_unit", type: "varchar", length: 8, default: "day" })
  rateUnit!: string;

  @Column({ type: "char", length: 3, default: "RON" })
  currency!: string;

  /** Cota TVA în procente. */
  @Column({ name: "vat_rate", type: "tinyint", unsigned: true, default: 21 })
  vatRate!: number;

  @Column({ name: "prices_include_vat", type: "boolean", default: true })
  pricesIncludeVat!: boolean;

  @Column({ name: "location_id", type: "int", unsigned: true, nullable: true })
  locationId!: number | null;

  @Column({ type: "varchar", length: 16 })
  state!: string;

  @Column({ type: "text" })
  docs!: string;

  @Column({ type: "text", nullable: true })
  images!: string | null;

  /** Câmpuri specifice tipului (apartament, utilaj), JSON. Vezi KIND_ATTRIBUTES. */
  @Column({ type: "text", nullable: true })
  attributes!: string | null;

  @Column({ type: "boolean", default: true })
  active!: boolean;

  @OneToOne(() => CarProfile, (profile) => profile.car)
  profile?: CarProfile;

  @OneToMany(() => Booking, (booking) => booking.car)
  bookings!: Booking[];
}
