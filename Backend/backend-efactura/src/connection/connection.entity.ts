import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";
import { UPDATED_AT_COLUMN } from "../common/timestamp-columns";

export type AnafEnvironment = "test" | "prod";
export const ANAF_ENVIRONMENTS: AnafEnvironment[] = ["test", "prod"];

/**
 * Conexiunea firmei la ANAF: aplicația OAuth înregistrată în SPV și token-urile obținute cu ea.
 * Un singur rând (id = 1). Client Secret-ul și token-urile sunt criptate (vezi common/crypto.ts).
 */
@Entity("efactura_settings")
export class EfacturaConnection {
  @PrimaryColumn({ type: "int", unsigned: true, default: 1 })
  id!: number;

  /** Mediul API e-Factura folosit la preluarea facturilor. Token-ul e același pentru ambele. */
  @Column({ type: "varchar", length: 8, default: "test" })
  environment!: AnafEnvironment;

  @Column({ name: "client_id", type: "varchar", length: 128, nullable: true })
  clientId!: string | null;

  @Column({ name: "client_secret_enc", type: "text", nullable: true })
  clientSecretEnc!: string | null;

  /** Callback URL-ul înregistrat la ANAF; trebuie să fie identic, caracter cu caracter. */
  @Column({ name: "redirect_uri", type: "varchar", length: 500, nullable: true })
  redirectUri!: string | null;

  /** CIF-ul firmei pentru SPV, fără prefixul RO. Gol = CUI-ul din „Date firmă”. */
  @Column({ type: "varchar", length: 16, nullable: true })
  cif!: string | null;

  @Column({ name: "access_token_enc", type: "text", nullable: true })
  accessTokenEnc!: string | null;

  @Column({ name: "refresh_token_enc", type: "text", nullable: true })
  refreshTokenEnc!: string | null;

  @Column({ name: "token_expires_at", type: "datetime", precision: 3, nullable: true })
  tokenExpiresAt!: Date | null;

  @Column({ name: "refresh_expires_at", type: "datetime", precision: 3, nullable: true })
  refreshExpiresAt!: Date | null;

  @Column({ name: "connected_at", type: "datetime", precision: 3, nullable: true })
  connectedAt!: Date | null;

  @Column({ name: "connected_by", type: "varchar", length: 254, nullable: true })
  connectedBy!: string | null;

  /**
   * Conectarea pornită din aplicație și încă neîncheiată. Ghidul ANAF cere ca `state` să rămână gol,
   * așa că un callback e acceptat doar cât timp există o astfel de conectare, o singură dată.
   */
  @Column({ name: "oauth_pending_until", type: "datetime", precision: 3, nullable: true })
  oauthPendingUntil!: Date | null;

  @Column({ name: "oauth_pending_by_id", type: "int", unsigned: true, nullable: true })
  oauthPendingById!: number | null;

  @Column({ name: "oauth_pending_by", type: "varchar", length: 254, nullable: true })
  oauthPendingBy!: string | null;

  /** Originea aplicației în care se întoarce browserul după callback. */
  @Column({ name: "oauth_return_origin", type: "varchar", length: 255, nullable: true })
  oauthReturnOrigin!: string | null;

  /** Ultima preluare reușită a facturilor din SPV. */
  @Column({ name: "last_sync_at", type: "datetime", precision: 3, nullable: true })
  lastSyncAt!: Date | null;

  @Column({ name: "updated_by", type: "int", unsigned: true, nullable: true })
  updatedBy!: number | null;

  @UpdateDateColumn(UPDATED_AT_COLUMN)
  updatedAt!: Date;
}
