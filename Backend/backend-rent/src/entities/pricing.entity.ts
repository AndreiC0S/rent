import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";

/**
 * Regulă de preț pe perioadă / sezon / zile din săptămână. Se aplică pe fiecare unitate facturată
 * (zi, noapte, oră…) a cărei dată cade în interval. Domeniul: o resursă anume, un tip, sau tot (ambele NULL).
 * La suprapuneri câștigă regula mai specifică (resursă > tip > global), apoi `priority` mai mare.
 */
@Entity("price_rules")
@Index("price_rule_scope", ["resourceId", "kind", "active"])
export class PriceRule {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ name: "resource_id", type: "int", unsigned: true, nullable: true })
  resourceId!: number | null;

  @Column({ type: "varchar", length: 16, nullable: true })
  kind!: string | null;

  /** Interval inclusiv; NULL = fără limită. */
  @Column({ name: "from_date", type: "date", nullable: true })
  fromDate!: string | null;

  @Column({ name: "to_date", type: "date", nullable: true })
  toDate!: string | null;

  /** Zilele săptămânii, 1=luni … 7=duminică, separate prin virgulă. NULL = toate. */
  @Column({ name: "days_of_week", type: "varchar", length: 20, nullable: true })
  daysOfWeek!: string | null;

  /** „fixed”: prețul pe unitate devine `value` (subunități); „percent”: tariful de bază ± `value` %. */
  @Column({ type: "varchar", length: 8 })
  mode!: string;

  @Column({ type: "int" })
  value!: number;

  @Column({ type: "smallint", default: 0 })
  priority!: number;

  @Column({ type: "boolean", default: true })
  active!: boolean;
}

/** Reducere pe durată: de la `min_units` unități facturate în sus, `percent` % din chiria de bază. */
@Entity("duration_discounts")
export class DurationDiscount {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "resource_id", type: "int", unsigned: true, nullable: true })
  resourceId!: number | null;

  @Column({ type: "varchar", length: 16, nullable: true })
  kind!: string | null;

  @Column({ name: "min_units", type: "int", unsigned: true })
  minUnits!: number;

  @Column({ type: "tinyint", unsigned: true })
  percent!: number;

  @Column({ type: "boolean", default: true })
  active!: boolean;
}

/** Serviciu sau produs adăugat la o rezervare: scaun copil, curățenie, transport utilaj, operator etc. */
@Entity("rental_extras")
export class RentalExtra {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  /** NULL = disponibil pentru orice tip de resursă. */
  @Column({ type: "varchar", length: 16, nullable: true })
  kind!: string | null;

  /** Subunități ale valutei. */
  @Column({ type: "int", unsigned: true })
  price!: number;

  @Column({ type: "char", length: 3, default: "RON" })
  currency!: string;

  /** „booking”: o dată pe rezervare; „unit”: înmulțit cu unitățile facturate. */
  @Column({ type: "varchar", length: 8, default: "booking" })
  charge!: string;

  @Column({ name: "vat_rate", type: "tinyint", unsigned: true, default: 21 })
  vatRate!: number;

  @Column({ name: "max_qty", type: "smallint", unsigned: true, default: 1 })
  maxQty!: number;

  @Column({ type: "boolean", default: true })
  active!: boolean;
}

/** Extra-urile salvate pe rezervare, cu prețul de la momentul rezervării. */
@Entity("booking_extras")
export class BookingExtra {
  @PrimaryColumn({ name: "booking_id", type: "int", unsigned: true })
  bookingId!: number;

  @PrimaryColumn({ name: "extra_id", type: "int", unsigned: true })
  extraId!: number;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ type: "smallint", unsigned: true })
  qty!: number;

  @Column({ name: "unit_price", type: "int", unsigned: true })
  unitPrice!: number;

  @Column({ type: "varchar", length: 8 })
  charge!: string;

  @Column({ type: "bigint", unsigned: true })
  total!: string;
}
