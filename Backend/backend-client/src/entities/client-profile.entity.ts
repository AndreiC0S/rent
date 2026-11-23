import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  Unique,
} from "typeorm";
import { RentalClient } from "./rental-client.entity";

export type ClientKind = "individual" | "company";

@Entity("client_profiles")
@Unique(["kind", "identifier"])
export class ClientProfile {
  @PrimaryColumn({ name: "client_id", type: "int", unsigned: true })
  clientId!: number;

  @OneToOne(() => RentalClient, { onDelete: "CASCADE" })
  @JoinColumn({ name: "client_id" })
  client!: RentalClient;

  @Column({ type: "enum", enum: ["individual", "company"] })
  kind!: ClientKind;

  @Column({ type: "varchar", length: 120, nullable: true })
  surname!: string | null;

  @Column({ name: "given_name", type: "varchar", length: 120, nullable: true })
  givenName!: string | null;

  @Column({ type: "varchar", length: 254, nullable: true })
  company!: string | null;

  @Column({ type: "varchar", length: 16, nullable: true })
  identifier!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  city!: string | null;

  @Column({ type: "varchar", length: 120, nullable: true })
  county!: string | null;

  @Column({ type: "varchar", length: 254, nullable: true })
  street!: string | null;
}