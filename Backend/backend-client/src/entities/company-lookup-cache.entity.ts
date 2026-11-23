import { Column, Entity, Index, PrimaryColumn } from "typeorm";

@Entity("company_lookup_cache")
@Index(["expiresAt"])
export class CompanyLookupCache {
  @PrimaryColumn({ type: "varchar", length: 10 })
  cui!: string;

  @Column({ name: "query_date", type: "date" })
  queryDate!: string;

  @Column({ type: "longtext" })
  payload!: string;

  @Column({ name: "expires_at", type: "datetime", precision: 3 })
  expiresAt!: Date;
}