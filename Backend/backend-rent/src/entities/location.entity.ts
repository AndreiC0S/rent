import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Punct de lucru / depozit / clădire unde se află resursele și unde se face predarea. */
@Entity("locations")
export class Location {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ type: "varchar", length: 300, nullable: true })
  address!: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone!: string | null;

  @Column({ type: "boolean", default: true })
  active!: boolean;
}
