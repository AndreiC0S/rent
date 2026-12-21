import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { UpdateCompanySettingsDto } from "./dto/update-company-settings.dto";
import { CompanySettings } from "./entities/company-settings.entity";
import { KIND_LABELS, parseKinds, RESOURCE_KINDS, type ResourceKind } from "./domain";

const SINGLETON_ID = 1;

@Injectable()
export class CompanyService {
  constructor(
    @InjectRepository(CompanySettings)
    private readonly settings: Repository<CompanySettings>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Jurnalul de audit trăiește în backend-auth; scriem direct în tabela comună, ca în restul proiectului. */
  private async logAudit(
    userId: number,
    userEmail: string | undefined,
    details: Record<string, unknown>,
  ) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, 'company.update', 'company', '1', ?, UTC_TIMESTAMP(3))`,
        [userId, userEmail ?? null, JSON.stringify(details)],
      );
    } catch {
      /* serviciul de identitate nu a pornit încă / tabela audit_log nu există — nu blocăm operațiunea */
    }
  }

  private present(row: CompanySettings | null) {
    return {
      name: row?.name ?? null,
      cui: row?.cui ?? null,
      registrationNumber: row?.registrationNumber ?? null,
      address: row?.address ?? null,
      representative: row?.representative ?? null,
      ...this.featuresOf(row),
      updatedAt: row?.updatedAt ?? null,
    };
  }

  private featuresOf(row: CompanySettings | null) {
    return {
      enabledKinds: parseKinds(row?.enabledKinds),
      efacturaEnabled: row?.efacturaEnabled ?? true,
    };
  }

  /** Opțiunile firmei de care depinde interfața; le poate citi orice utilizator autentificat. */
  async features() {
    return this.featuresOf(await this.settings.findOneBy({ id: SINGLETON_ID }));
  }

  /**
   * Un tip nu poate fi dezactivat cât timp are rezervări confirmate sau în derulare:
   * ele ar dispărea din ecrane, dar resursa ar rămâne ocupată.
   */
  private async assertCanDisable(kinds: ResourceKind[]) {
    for (const kind of kinds) {
      let open = 0;
      try {
        const rows = (await this.dataSource.query(
          `SELECT COUNT(*) AS n FROM bookings b JOIN cars c ON c.id = b.vehicle
           WHERE c.kind = ? AND b.status IN ('confirmed','active')`,
          [kind],
        )) as Array<{ n: number | string }>;
        open = Number(rows[0]?.n ?? 0);
      } catch {
        /* backend-rent nu a creat încă tabelele — nu există rezervări */
      }
      if (open > 0)
        throw new BadRequestException(
          `Nu poți renunța la ${KIND_LABELS[kind]}: există ${open} rezervări confirmate sau în derulare. Finalizează-le sau anulează-le mai întâi.`,
        );
    }
  }

  async get() {
    return this.present(await this.settings.findOneBy({ id: SINGLETON_ID }));
  }

  async update(
    dto: UpdateCompanySettingsDto,
    userId: number,
    userEmail?: string,
  ) {
    const row =
      (await this.settings.findOneBy({ id: SINGLETON_ID })) ??
      this.settings.create({ id: SINGLETON_ID });
    if (dto.name !== undefined) row.name = dto.name.trim() || null;
    if (dto.cui !== undefined)
      row.cui = dto.cui.trim().replace(/^RO/i, "").toUpperCase() || null;
    if (dto.registrationNumber !== undefined)
      row.registrationNumber = dto.registrationNumber.trim() || null;
    if (dto.address !== undefined) row.address = dto.address.trim() || null;
    if (dto.representative !== undefined)
      row.representative = dto.representative.trim() || null;
    if (dto.enabledKinds !== undefined) {
      const next = RESOURCE_KINDS.filter((k) => dto.enabledKinds!.includes(k));
      const removed = parseKinds(row.enabledKinds).filter((k) => !next.includes(k));
      await this.assertCanDisable(removed);
      row.enabledKinds = next.join(",");
    }
    if (dto.efacturaEnabled !== undefined) row.efacturaEnabled = dto.efacturaEnabled;
    row.updatedBy = userId;
    const saved = await this.settings.save(row);
    await this.logAudit(userId, userEmail, { ...dto });
    return this.present(saved);
  }
}
