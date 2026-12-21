import { Column, Entity, PrimaryColumn } from "typeorm";

/** Cursul BNR: câți lei (RON) valorează o unitate din valută, la data publicării. */
@Entity("exchange_rates")
export class ExchangeRate {
  @PrimaryColumn({ name: "rate_date", type: "date" })
  rateDate!: string;

  @PrimaryColumn({ type: "char", length: 3 })
  currency!: string;

  @Column({ type: "decimal", precision: 12, scale: 6 })
  rate!: string;

  /** „BNR” sau „manual”. */
  @Column({ type: "varchar", length: 8, default: "BNR" })
  source!: string;
}
