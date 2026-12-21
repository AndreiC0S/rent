"use client";
import { useEffect, useState, type FormEvent } from "react";
import { day, money, type Car } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import {
  createDamageReport,
  createMaintenanceRecord,
  listDamageReports,
  listMaintenanceOpen,
  listMaintenanceRecords,
  updateDamageReport,
  updateMaintenanceRecord,
} from "../api";
import {
  maintenanceKindLabels,
  severityLabels,
  type DamageReport,
  type MaintenanceRecord,
} from "../types";

function vehicleLabel(v: { name?: string | null; make?: string | null; model?: string | null; plate?: string | null }) {
  const name = v.name || [v.make, v.model].filter(Boolean).join(" ");
  return [name, v.plate].filter(Boolean).join(" · ") || "—";
}

export function MaintenancePanel({
  cars,
  canWrite,
}: {
  cars: Car[];
  canWrite: boolean;
}) {
  const [vehicleFilter, setVehicleFilter] = useState<number | "">("");
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [damage, setDamage] = useState<DamageReport[]>([]);
  const [open, setOpen] = useState<{
    maintenance: MaintenanceRecord[];
    damage: DamageReport[];
  } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [showDamageForm, setShowDamageForm] = useState(false);

  useEffect(() => {
    let live = true;
    const vehicleId = vehicleFilter || undefined;
    Promise.all([
      vehicleId ? listMaintenanceRecords(vehicleId) : Promise.resolve([]),
      vehicleId ? listDamageReports(vehicleId) : Promise.resolve([]),
      listMaintenanceOpen(),
    ])
      .then(([m, d, o]) => {
        if (!live) return;
        setMaintenance(m);
        setDamage(d);
        setOpen(o);
        setLoaded(true);
      })
      .catch((e) => live && setError(err(e)));
    return () => {
      live = false;
    };
  }, [vehicleFilter, reload]);

  async function run(
    action: () => Promise<unknown>,
    message: string,
    after?: () => void,
  ) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
      setNotice(message);
      after?.();
      setReload((n) => n + 1);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  function submitMaintenance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      vehicleId: Number(data.get("vehicleId")),
      kind: data.get("kind"),
      description: data.get("description"),
      cost: data.get("cost") ? Number(data.get("cost")) : undefined,
      odometer: data.get("odometer") ? Number(data.get("odometer")) : undefined,
      performedAt: data.get("performedAt"),
      performedBy: data.get("performedBy") || undefined,
    };
    void run(() => createMaintenanceRecord(body), "Înregistrare de service salvată.", () => {
      form.reset();
      setShowMaintenanceForm(false);
    });
  }

  function submitDamage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      vehicleId: Number(data.get("vehicleId")),
      severity: data.get("severity"),
      description: data.get("description"),
      cost: data.get("cost") ? Number(data.get("cost")) : undefined,
      reportedAt: data.get("reportedAt"),
    };
    void run(() => createDamageReport(body), "Raport de daună salvat.", () => {
      form.reset();
      setShowDamageForm(false);
    });
  }

  const maintenanceList = vehicleFilter ? maintenance : open?.maintenance ?? [];
  const damageList = vehicleFilter ? damage : open?.damage ?? [];
  const openCount =
    (open?.maintenance.length || 0) +
    (open?.damage.filter((d) => d.status === "open").length || 0);

  return (
    <section className="panel">
      <div className="client-tools">
        <div>
          <h2>Întreținere &amp; daune</h2>
          <p>
            {loaded
              ? `${openCount} ${openCount === 1 ? "problemă deschisă" : "probleme deschise"} în flotă`
              : "Se încarcă…"}
          </p>
        </div>
        <label>
          Vehicul
          <select
            value={vehicleFilter}
            onChange={(e) =>
              setVehicleFilter(e.target.value ? Number(e.target.value) : "")
            }
          >
            <option value="">Toate vehiculele (doar probleme deschise)</option>
            {cars.map((c) => (
              <option key={c.id} value={c.id}>
                {vehicleLabel(c)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      {error && <p role="alert">{error}</p>}

      <h3>Service &amp; reparații</h3>
      {canWrite && (
        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={() => setShowMaintenanceForm((v) => !v)}
          >
            {showMaintenanceForm ? "Anulează" : "+ Adaugă intervenție"}
          </button>
        </div>
      )}
      {showMaintenanceForm && (
        <form className="panel vehicle-form" onSubmit={submitMaintenance}>
          <div className="grid">
            <label>
              Vehicul
              <select name="vehicleId" required defaultValue={vehicleFilter || ""}>
                <option value="" disabled>
                  Alege un vehicul
                </option>
                {cars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {vehicleLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tip
              <select name="kind" defaultValue="service">
                <option value="service">Revizie</option>
                <option value="repair">Reparație</option>
                <option value="other">Altceva</option>
              </select>
            </label>
            <label>
              Data
              <input type="date" name="performedAt" required defaultValue={day()} />
            </label>
            <label>
              Cost (RON)
              <input type="number" name="cost" min="0" step=".01" />
            </label>
            <label>
              Kilometraj
              <input type="number" name="odometer" min="0" step="1" />
            </label>
            <label>
              Service / atelier
              <input type="text" name="performedBy" maxLength={120} />
            </label>
          </div>
          <label>
            Descriere
            <input type="text" name="description" required maxLength={254} />
          </label>
          <div className="actions">
            <button disabled={busy}>Salvează</button>
          </div>
        </form>
      )}
      {maintenanceList.length > 0 && (
        <div className="users-head maint-head">
          <span>Vehicul</span>
          <span>Tip</span>
          <span>Descriere</span>
          <span>Cost</span>
          <span>Data</span>
          <span>Stare</span>
          <span>Acțiuni</span>
        </div>
      )}
      {maintenanceList.map((m) => (
        <article className="user-row maint-row" key={m.id}>
          <span>{vehicleLabel(m)}</span>
          <span>{maintenanceKindLabels[m.kind] || m.kind}</span>
          <small>{m.description}</small>
          <small>{m.cost != null ? money(m.cost) : "—"}</small>
          <small>{new Date(m.performedAt).toLocaleDateString("ro-RO")}</small>
          <span className={`status ${m.status === "open" ? "status-service" : "status-active"}`}>
            {m.status === "open" ? "Deschisă" : "Finalizată"}
          </span>
          <span>
            {canWrite && m.status === "open" && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  run(
                    () => updateMaintenanceRecord(m.id, { status: "done" }),
                    "Intervenție finalizată.",
                  )
                }
              >
                Finalizează
              </button>
            )}
          </span>
        </article>
      ))}
      {!maintenanceList.length && loaded && (
        <div className="empty-state">
          <p>Nimic de semnalat.</p>
        </div>
      )}

      <h3>Daune</h3>
      {canWrite && (
        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={() => setShowDamageForm((v) => !v)}
          >
            {showDamageForm ? "Anulează" : "+ Raportează daună"}
          </button>
        </div>
      )}
      {showDamageForm && (
        <form className="panel vehicle-form" onSubmit={submitDamage}>
          <div className="grid">
            <label>
              Vehicul
              <select name="vehicleId" required defaultValue={vehicleFilter || ""}>
                <option value="" disabled>
                  Alege un vehicul
                </option>
                {cars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {vehicleLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Severitate
              <select name="severity" defaultValue="minor">
                <option value="minor">Minoră</option>
                <option value="major">Majoră</option>
              </select>
            </label>
            <label>
              Data
              <input type="date" name="reportedAt" required defaultValue={day()} />
            </label>
            <label>
              Cost estimat (RON)
              <input type="number" name="cost" min="0" step=".01" />
            </label>
          </div>
          <label>
            Descriere
            <input type="text" name="description" required maxLength={254} />
          </label>
          <div className="actions">
            <button disabled={busy}>Salvează</button>
          </div>
        </form>
      )}
      {damageList.length > 0 && (
        <div className="users-head maint-head">
          <span>Vehicul</span>
          <span>Severitate</span>
          <span>Descriere</span>
          <span>Cost</span>
          <span>Data</span>
          <span>Stare</span>
          <span>Acțiuni</span>
        </div>
      )}
      {damageList.map((d) => (
        <article className="user-row maint-row" key={d.id}>
          <span>{vehicleLabel(d)}</span>
          <span>{severityLabels[d.severity] || d.severity}</span>
          <small>{d.description}</small>
          <small>{d.cost != null ? money(d.cost) : "—"}</small>
          <small>{new Date(d.reportedAt).toLocaleDateString("ro-RO")}</small>
          <span className={`status ${d.status === "open" ? (d.severity === "major" ? "status-inspection" : "status-service") : "status-active"}`}>
            {d.status === "open" ? "Deschisă" : "Rezolvată"}
          </span>
          <span>
            {canWrite && d.status === "open" && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  run(
                    () => updateDamageReport(d.id, { status: "resolved" }),
                    "Daună rezolvată.",
                  )
                }
              >
                Marchează rezolvată
              </button>
            )}
          </span>
        </article>
      ))}
      {!damageList.length && loaded && (
        <div className="empty-state">
          <p>Nicio daună semnalată.</p>
        </div>
      )}
    </section>
  );
}
