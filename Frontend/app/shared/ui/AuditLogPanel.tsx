"use client";
import { useState } from "react";
import { listAuditLog, type AuditLogEntry } from "@/shared/api";
import { err } from "@/shared/lib/errors";

export const actionLabels: Record<string, string> = {
  "user.create": "Utilizator creat",
  "user.update": "Utilizator modificat",
  "user.delete": "Utilizator șters",
  "user.password_change": "Parolă schimbată de utilizator",
  "user.reset_link_create": "Link de resetare generat",
  "user.password_reset": "Parolă resetată prin link",
  "password_request.create": "Cerere de schimbare parolă trimisă",
  "password_request.approve": "Cerere de schimbare parolă aprobată",
  "password_request.reject": "Cerere de schimbare parolă respinsă",
  "password_request.cancel": "Cerere de schimbare parolă anulată",
  "user.sessions_revoke": "Deconectare de pe celelalte dispozitive",
  "role.create": "Rol creat",
  "role.update": "Rol modificat",
  "company.update": "Date firmă modificate",
  "booking.create": "Rezervare creată",
  "booking.cancel": "Rezervare anulată",
  "booking.handover": "Vehicul predat",
  "booking.return": "Vehicul returnat",
  "booking.no_show": "Client absent",
  "booking.complete": "Închiriere finalizată",
  "car.create": "Vehicul adăugat în flotă",
  "car.update": "Vehicul actualizat",
  "vehicle.block.create": "Interval blocat pentru vehicul",
  "vehicle.block.delete": "Blocare vehicul ștearsă",
  "client.create": "Client creat",
  "client.update": "Client modificat",
  "client.bank_add": "Cont bancar adăugat",
  "maintenance.create": "Intervenție de service înregistrată",
  "maintenance.update": "Intervenție de service actualizată",
  "damage.create": "Daună raportată",
  "damage.update": "Daună actualizată",
};

export function formatDetails(entry: AuditLogEntry): string {
  const d = (entry.details || {}) as Record<string, unknown>;
  const parts = (...values: unknown[]) =>
    values
      .filter((v) => v !== null && v !== undefined && v !== "")
      .map(String)
      .join(" · ") || "—";
  switch (entry.action) {
    case "user.create":
    case "user.update":
      return parts(
        d.email,
        d.role,
        d.active === false ? "dezactivat" : d.active === true ? "activ" : null,
      );
    case "user.delete":
    case "user.reset_link_create":
      return parts(d.email, d.role);
    case "role.create":
    case "role.update":
      return parts(
        d.label,
        Array.isArray(d.permissions)
          ? `${d.permissions.length} permisiuni`
          : null,
      );
    case "password_request.create":
      return parts(d.reason);
    case "password_request.approve":
    case "password_request.reject":
      return parts(d.note);
    case "user.password_change":
      return typeof d.requestId === "number"
        ? `Prin cererea de schimbare #${d.requestId}`
        : "—";
    case "user.sessions_revoke":
      return typeof d.count === "number" ? `${d.count} sesiuni închise` : "—";
    case "company.update":
      return Object.keys(d).length ? `Câmpuri: ${Object.keys(d).join(", ")}` : "—";
    case "booking.create":
      return parts(
        d.vehicle,
        d.client,
        d.start && d.finish ? `${d.start} – ${d.finish}` : null,
        typeof d.total === "number" ? `${d.total} RON` : null,
      );
    case "booking.cancel":
    case "booking.no_show":
    case "booking.complete":
      return parts(d.vehicle, d.period);
    case "vehicle.block.create":
    case "vehicle.block.delete":
      return parts(d.vehicle, d.from && d.to ? `${d.from} – ${d.to}` : null, d.reason);
    case "car.create":
    case "car.update":
      return parts(d.vehicle, d.state);
    case "booking.handover":
    case "booking.return":
      return parts(
        d.vehicle,
        typeof d.km === "number" ? `${d.km} km` : null,
        typeof d.fuel === "number" ? `${d.fuel}% combustibil` : null,
        d.notes,
      );
    case "client.create":
    case "client.update":
      return parts(d.name, d.email, d.phone, d.kind);
    case "client.bank_add":
      return parts(d.bank, d.iban, d.currency);
    case "maintenance.create":
      return parts(d.vehicle, d.kind, d.description, typeof d.cost === "number" ? `${d.cost} RON` : null);
    case "maintenance.update":
      return parts(d.vehicle, d.status);
    case "damage.create":
      return parts(d.vehicle, d.severity, d.description, typeof d.cost === "number" ? `${d.cost} RON` : null);
    case "damage.update":
      return parts(d.vehicle, d.status);
    default:
      return (
        Object.entries(d)
          .map(([k, v]) => `${k}: ${v}`)
          .join(" · ") || "—"
      );
  }
}

export function AuditLogPanel({
  entityType,
  entityId,
  title = "Jurnal de audit",
  subtitle = "Ultimele operațiuni sensibile și cine le-a făcut.",
  compact = false,
}: {
  entityType?: string;
  entityId?: string | number;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  const [entries, setEntries] = useState<AuditLogEntry[] | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  function load() {
    if (loaded) return;
    setLoaded(true);
    listAuditLog({ entityType, entityId })
      .then(setEntries)
      .catch((e) => setError(err(e)));
  }

  if (compact)
    return (
      <details
        className="audit-inline"
        onToggle={(e) => e.currentTarget.open && load()}
      >
        <summary>{title}</summary>
        <div className="audit-inline-body">
          {error && <p role="alert">{error}</p>}
          {loaded && !entries && !error && <p>Se încarcă…</p>}
          {entries?.map((entry) => (
            <p className="audit-inline-row" key={entry.id}>
              <strong>{actionLabels[entry.action] || entry.action}</strong>
              {" — "}
              {formatDetails(entry)}
              <small>
                {" "}
                · {entry.actorEmail || "—"} ·{" "}
                {new Date(entry.createdAt).toLocaleString("ro-RO")}
              </small>
            </p>
          ))}
          {entries && !entries.length && <p>Niciun eveniment înregistrat încă.</p>}
        </div>
      </details>
    );

  return (
    <section className="panel users-panel audit-panel">
      <details onToggle={(e) => e.currentTarget.open && load()}>
        <summary>
          <span>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </span>
        </summary>
        <div className="audit-body">
          {error && <p role="alert">{error}</p>}
          {loaded && !entries && !error && <p>Se încarcă jurnalul…</p>}
          {entries && entries.length > 0 && (
            <div className="users-head audit-head">
              <span>Acțiune</span>
              <span>Utilizator</span>
              <span>Detalii</span>
              <span>Data</span>
            </div>
          )}
          {entries?.map((entry) => (
            <article className="user-row audit-row" key={entry.id}>
              <span className="user-role">
                {actionLabels[entry.action] || entry.action}
              </span>
              <span>{entry.actorEmail || "—"}</span>
              <small className="audit-details">{formatDetails(entry)}</small>
              <small>{new Date(entry.createdAt).toLocaleString("ro-RO")}</small>
            </article>
          ))}
          {entries && !entries.length && (
            <p>Niciun eveniment înregistrat încă.</p>
          )}
        </div>
      </details>
    </section>
  );
}
