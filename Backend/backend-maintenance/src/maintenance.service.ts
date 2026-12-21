import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { Actor } from "./domain";
import { CreateDamageDto } from "./dto/create-damage.dto";
import { CreateMaintenanceDto } from "./dto/create-maintenance.dto";
import { ListDamageQueryDto } from "./dto/list-damage-query.dto";
import { ListMaintenanceQueryDto } from "./dto/list-maintenance-query.dto";
import { UpdateDamageDto } from "./dto/update-damage.dto";
import { UpdateMaintenanceDto } from "./dto/update-maintenance.dto";
import { DamageReport } from "./entities/damage-report.entity";
import { MaintenanceRecord } from "./entities/maintenance-record.entity";

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectRepository(MaintenanceRecord)
    private readonly records: Repository<MaintenanceRecord>,
    @InjectRepository(DamageReport)
    private readonly damages: Repository<DamageReport>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Jurnalul de audit trăiește în backend-auth; scriem direct în tabela comună, ca în restul proiectului. */
  private async logAudit(
    actorInfo: Actor,
    action: string,
    entityType: "maintenance" | "damage",
    entityId: number,
    details: Record<string, unknown>,
  ) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
        [
          actorInfo.id,
          actorInfo.email,
          action,
          entityType,
          String(entityId),
          JSON.stringify(details),
        ],
      );
    } catch {
      /* serviciul de identitate nu a pornit încă / tabela audit_log nu există — nu blocăm operațiunea */
    }
  }

  private async assertVehicleExists(vehicleId: number) {
    const rows = await this.dataSource.query("SELECT id FROM cars WHERE id=?", [
      vehicleId,
    ]);
    if (!rows.length) throw new NotFoundException("Resursă inexistentă.");
  }

  async listMaintenance(query: ListMaintenanceQueryDto) {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (query.vehicleId) {
      conditions.push("m.vehicle_id=?");
      params.push(query.vehicleId);
    }
    if (query.status) {
      conditions.push("m.status=?");
      params.push(query.status);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    return this.dataSource.query(
      `SELECT m.id,m.vehicle_id AS vehicleId,m.kind,m.description,m.cost/100.0 AS cost,m.odometer,
        DATE_FORMAT(m.performed_at,'%Y-%m-%d') AS performedAt,m.performed_by AS performedBy,m.status,
        m.created_by AS createdBy,DATE_FORMAT(m.created_at,'%Y-%m-%dT%H:%i:%sZ') AS createdAt,
        c.kind,c.name,c.make,c.model,c.plate
       FROM maintenance_records m LEFT JOIN cars c ON c.id=m.vehicle_id
       ${where} ORDER BY m.performed_at DESC,m.id DESC LIMIT 200`,
      params,
    );
  }

  async createMaintenance(dto: CreateMaintenanceDto, actorInfo: Actor) {
    await this.assertVehicleExists(dto.vehicleId);
    const saved = await this.records.save(
      this.records.create({
        vehicleId: dto.vehicleId,
        kind: dto.kind,
        description: dto.description,
        cost: dto.cost != null ? Math.round(dto.cost * 100) : null,
        odometer: dto.odometer ?? null,
        performedAt: dto.performedAt,
        performedBy: dto.performedBy ?? null,
        status: dto.status ?? "open",
        createdBy: actorInfo.id,
      }),
    );
    await this.logAudit(actorInfo, "maintenance.create", "maintenance", saved.id, {
      vehicle: await this.vehicleLabel(dto.vehicleId),
      kind: dto.kind,
      description: dto.description,
      cost: dto.cost ?? null,
    });
    return { id: saved.id };
  }

  async updateMaintenance(id: number, dto: UpdateMaintenanceDto, actorInfo: Actor) {
    const row = await this.records.findOne({ where: { id } });
    if (!row) throw new NotFoundException("Înregistrare inexistentă.");
    if (dto.kind !== undefined) row.kind = dto.kind;
    if (dto.description !== undefined) row.description = dto.description;
    if (dto.cost !== undefined) row.cost = Math.round(dto.cost * 100);
    if (dto.odometer !== undefined) row.odometer = dto.odometer;
    if (dto.performedAt !== undefined) row.performedAt = dto.performedAt;
    if (dto.performedBy !== undefined) row.performedBy = dto.performedBy;
    if (dto.status !== undefined) row.status = dto.status;
    await this.records.save(row);
    await this.logAudit(actorInfo, "maintenance.update", "maintenance", id, {
      vehicle: await this.vehicleLabel(row.vehicleId),
      status: dto.status ?? row.status,
    });
    return { ok: true };
  }

  async listDamage(query: ListDamageQueryDto) {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (query.vehicleId) {
      conditions.push("d.vehicle_id=?");
      params.push(query.vehicleId);
    }
    if (query.status) {
      conditions.push("d.status=?");
      params.push(query.status);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    return this.dataSource.query(
      `SELECT d.id,d.vehicle_id AS vehicleId,d.booking_id AS bookingId,d.severity,d.description,
        d.cost/100.0 AS cost,DATE_FORMAT(d.reported_at,'%Y-%m-%d') AS reportedAt,d.status,
        d.created_by AS createdBy,DATE_FORMAT(d.created_at,'%Y-%m-%dT%H:%i:%sZ') AS createdAt,
        c.kind,c.name,c.make,c.model,c.plate
       FROM damage_reports d LEFT JOIN cars c ON c.id=d.vehicle_id
       ${where} ORDER BY d.reported_at DESC,d.id DESC LIMIT 200`,
      params,
    );
  }

  async createDamage(dto: CreateDamageDto, actorInfo: Actor) {
    await this.assertVehicleExists(dto.vehicleId);
    const saved = await this.damages.save(
      this.damages.create({
        vehicleId: dto.vehicleId,
        bookingId: dto.bookingId ?? null,
        severity: dto.severity ?? "minor",
        description: dto.description,
        cost: dto.cost != null ? Math.round(dto.cost * 100) : null,
        reportedAt: dto.reportedAt,
        status: "open",
        createdBy: actorInfo.id,
      }),
    );
    await this.logAudit(actorInfo, "damage.create", "damage", saved.id, {
      vehicle: await this.vehicleLabel(dto.vehicleId),
      severity: dto.severity ?? "minor",
      description: dto.description,
      cost: dto.cost ?? null,
    });
    return { id: saved.id };
  }

  async updateDamage(id: number, dto: UpdateDamageDto, actorInfo: Actor) {
    const row = await this.damages.findOne({ where: { id } });
    if (!row) throw new NotFoundException("Raport inexistent.");
    if (dto.severity !== undefined) row.severity = dto.severity;
    if (dto.description !== undefined) row.description = dto.description;
    if (dto.cost !== undefined) row.cost = Math.round(dto.cost * 100);
    if (dto.status !== undefined) {
      row.status = dto.status;
      row.resolvedAt = dto.status === "resolved" ? new Date() : null;
    }
    await this.damages.save(row);
    await this.logAudit(actorInfo, "damage.update", "damage", id, {
      vehicle: await this.vehicleLabel(row.vehicleId),
      status: dto.status ?? row.status,
    });
    return { ok: true };
  }

  private async vehicleLabel(vehicleId: number) {
    const rows = await this.dataSource.query(
      "SELECT name,make,model,plate FROM cars WHERE id=?",
      [vehicleId],
    );
    const car = rows[0] as { name?: string | null; make?: string | null; model?: string | null; plate?: string | null } | undefined;
    if (!car) return `#${vehicleId}`;
    const name = car.name?.trim() || [car.make, car.model].filter(Boolean).join(" ");
    return car.plate ? `${name} · ${car.plate}` : name;
  }

  async openSummary() {
    const [maintenance, damage] = await Promise.all([
      this.listMaintenance({ status: "open" } as ListMaintenanceQueryDto),
      this.listDamage({ status: "open" } as ListDamageQueryDto),
    ]);
    return { maintenance, damage };
  }
}
