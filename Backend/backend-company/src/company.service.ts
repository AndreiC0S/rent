import { Injectable } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { UpdateCompanySettingsDto } from "./dto/update-company-settings.dto";
import { CompanySettings } from "./entities/company-settings.entity";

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
      updatedAt: row?.updatedAt ?? null,
    };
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
    row.updatedBy = userId;
    const saved = await this.settings.save(row);
    await this.logAudit(userId, userEmail, { ...dto });
    return this.present(saved);
  }
}
