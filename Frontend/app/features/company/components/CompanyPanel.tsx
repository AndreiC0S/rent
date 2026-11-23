"use client";
import { useEffect, useState, type FormEvent } from "react";
import { companyLookup } from "@/features/clients/api";
import { err } from "@/shared/lib/errors";
import { getCompany, saveCompany } from "../api";

const empty = {
  name: "",
  cui: "",
  registrationNumber: "",
  address: "",
  representative: "",
};
type Form = typeof empty;

export function CompanyPanel({
  canWrite,
  canLookup,
}: {
  canWrite: boolean;
  canLookup: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    getCompany()
      .then((data) => {
        if (!live) return;
        setForm({
          name: data.name || "",
          cui: data.cui || "",
          registrationNumber: data.registrationNumber || "",
          address: data.address || "",
          representative: data.representative || "",
        });
        setUpdatedAt(data.updatedAt);
        setLoaded(true);
      })
      .catch((e) => live && setError(err(e)));
    return () => {
      live = false;
    };
  }, []);

  function set(key: keyof Form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function lookup() {
    if (lookupBusy || !form.cui.trim()) return;
    setLookupBusy(true);
    setNotice("");
    setError("");
    try {
      const company = await companyLookup(form.cui);
      setForm((current) => ({
        ...current,
        cui: company.cui || current.cui,
        name: company.companyName || current.name,
        registrationNumber:
          company.tradeRegistration || current.registrationNumber,
        address:
          [company.street, company.city, company.county]
            .filter(Boolean)
            .join(", ") || current.address,
      }));
      setNotice(
        `Date preluate de la ANAF${company.registrationStatus ? ` · ${company.registrationStatus}` : ""}.`,
      );
    } catch (e) {
      setError(err(e));
    } finally {
      setLookupBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const data = await saveCompany(form);
      setUpdatedAt(data.updatedAt);
      setNotice("Datele firmei au fost salvate.");
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  if (!loaded && !error)
    return (
      <section className="panel">
        <p>Se încarcă datele firmei…</p>
      </section>
    );

  return (
    <form className="panel" onSubmit={save}>
      <h2>Date firmă</h2>
      <p>
        CUI, adresă și reprezentant legal. Aceste date completează automat
        câmpurile <code>{"{{company.*}}"}</code> din contracte.
      </p>
      <div className="grid">
        <label>
          Denumire firmă
          <input
            value={form.name}
            maxLength={254}
            readOnly={!canWrite}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label>
          CUI firmă
          <div className="cui-lookup-field">
            <input
              value={form.cui}
              maxLength={16}
              readOnly={!canWrite}
              pattern="([Rr][Oo])?[0-9]{2,10}"
              onChange={(e) => set("cui", e.target.value)}
            />
            {canWrite && canLookup && (
              <button
                type="button"
                className="cui-lookup-button"
                title="Verifică și completează datele din ANAF"
                aria-label="Verifică și completează datele din ANAF"
                disabled={lookupBusy || !/^([Rr][Oo])?\d{2,10}$/.test(form.cui)}
                onClick={() => void lookup()}
              >
                {lookupBusy ? "…" : "✓"}
              </button>
            )}
          </div>
        </label>
        <label>
          Nr. Registrul Comerțului
          <input
            value={form.registrationNumber}
            maxLength={60}
            readOnly={!canWrite}
            onChange={(e) => set("registrationNumber", e.target.value)}
          />
        </label>
        <label>
          Adresă firmă
          <input
            value={form.address}
            maxLength={254}
            readOnly={!canWrite}
            onChange={(e) => set("address", e.target.value)}
          />
        </label>
        <label>
          Reprezentant legal
          <input
            value={form.representative}
            maxLength={120}
            readOnly={!canWrite}
            onChange={(e) => set("representative", e.target.value)}
          />
        </label>
      </div>
      {notice && (
        <small className="company-lookup-status" role="status">
          {notice}
        </small>
      )}
      {error && <p role="alert">{error}</p>}
      {canWrite && (
        <div className="actions">
          <button disabled={busy}>Salvează datele firmei</button>
        </div>
      )}
      {updatedAt && (
        <small>
          Ultima actualizare: {new Date(updatedAt).toLocaleString("ro-RO")}
        </small>
      )}
    </form>
  );
}
