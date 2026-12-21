import { useEffect, useState, type FormEvent } from "react";
import type { RentLocation } from "@/shared/api";
import { listLocations, saveLocation } from "../api";

const empty = { name: "", address: "", phone: "", active: true };

/** Puncte de lucru / depozite / clădiri: unde stau resursele și unde se face predarea. */
export function LocationsPanel({ canWrite }: { canWrite: boolean }) {
  const [rows, setRows] = useState<RentLocation[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    listLocations()
      .then(setRows)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  useEffect(() => {
    void load();
  }, []);

  function start(row: RentLocation | null) {
    setEditingId(row?.id ?? null);
    setForm(row ? { name: row.name, address: row.address ?? "", phone: row.phone ?? "", active: row.active } : empty);
    setOpen(true);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveLocation(editingId, form);
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="client-tools">
        <div>
          <h2>Locații</h2>
          <p>Puncte de lucru, depozite sau clădiri. Le alegi pe fiecare resursă și la filtrare.</p>
        </div>
        {canWrite && !open && <button onClick={() => start(null)}>+ Adaugă locație</button>}
      </div>
      {open && (
        <form className="grid" onSubmit={submit}>
          <label>
            Denumire
            <input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            Adresă
            <input maxLength={300} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </label>
          <label>
            Telefon
            <input maxLength={40} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
            Activă
          </label>
          <div className="actions">
            <button disabled={busy}>{busy ? "Se salvează…" : "Salvează"}</button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>
              Anulează
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="location-list">
        {rows.map((row) => (
          <div key={row.id} className={`location-row${row.active ? "" : " inactive"}`}>
            <strong>{row.name}</strong>
            <span>{row.address || "—"}</span>
            <span>{row.phone || "—"}</span>
            <span>
              {row.resources} {row.resources === 1 ? "resursă" : "resurse"}
            </span>
            {canWrite ? (
              <button type="button" className="secondary" onClick={() => start(row)}>
                Editează
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
        {!rows.length && !open && (
          <div className="empty-state">
            <p>Nu ai adăugat încă nicio locație.</p>
          </div>
        )}
      </div>
    </section>
  );
}
