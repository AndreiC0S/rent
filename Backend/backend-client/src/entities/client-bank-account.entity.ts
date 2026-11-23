import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { RentalClient } from "./rental-client.entity";

@Entity("client_bank_accounts")
@Unique(["clientId", "iban"])
export class ClientBankAccount {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ name: "client_id", type: "int", unsigned: true })
  clientId!: number;

  @ManyToOne(() => RentalClient, (client) => client.banks, { onDelete: "CASCADE" })
  @JoinColumn({ name: "client_id" })
  client!: RentalClient;

  @Column({ type: "varchar", length: 34 })
  iban!: string;

  @Column({ type: "varchar", length: 120, nullable: true })
  bank!: string | null;

  @Column({ type: "char", length: 3 })
  currency!: string;
}