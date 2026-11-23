import {
  Column,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { ClientBankAccount } from "./client-bank-account.entity";
import { ClientProfile } from "./client-profile.entity";

@Entity("rental_clients")
@Index(["name"])
export class RentalClient {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({
    name: "account_id",
    type: "int",
    unsigned: true,
    unique: true,
    nullable: true,
  })
  accountId!: number | null;

  @Column({ type: "varchar", length: 254 })
  name!: string;

  @Column({ type: "varchar", length: 254, nullable: true })
  email!: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone!: string | null;

  @OneToOne(() => ClientProfile, (profile) => profile.client)
  profile?: ClientProfile;

  @OneToMany(() => ClientBankAccount, (bank) => bank.client)
  banks!: ClientBankAccount[];
}