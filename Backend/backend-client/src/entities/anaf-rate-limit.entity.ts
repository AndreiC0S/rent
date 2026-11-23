import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity("anaf_rate_limit")
export class AnafRateLimit {
  @PrimaryColumn({ type: "tinyint", unsigned: true })
  id!: number;

  @Column({
    name: "last_request_at",
    type: "datetime",
    precision: 3,
    nullable: true,
  })
  lastRequestAt!: Date | null;
}