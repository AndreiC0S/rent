"use client";
import { useEffect, useState, type FormEvent } from "react";
import { companyLookup } from "@/features/clients/api";
import { EfacturaConnection } from "@/features/efactura/components/EfacturaConnection";
import { kindPlural, type ResourceKind } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { getCompany, saveCompany } from "../api";
import { useCompanyFeatures } from "../features";

const KINDS: { kind: ResourceKind; hint: string }[] = [
  { kind: "vehicle", hint: "Autoturisme, autoutilitare, motociclete — cu km, combustibil și ITP/RCA." },
  { kind: "apartment", hint: "Închiriere pe nopți, cu check-in/check-out și curățenie după plecare." },
  { kind: "equipment", hint: "Utilaje și echipamente, pe oră sau pe zi, cu contor de ore." },
];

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
  canViewEfactura,
  canWriteEfactura,
}: {
  canWrite: boolean;
  canLookup: boolean;
  canViewEfactura: boolean;
  canWriteEfactura: boolean;
}) {
  const features = useCompanyFeatures();
  const [kinds, setKinds] = useState<ResourceKind[]>(["vehicle"]);
  const [efactura, setEfactura] = useState(true);
  const [optionsBusy, setOptionsBusy] = useState(false);
  const [optionsNotice, setOptionsNotice] = useState("");
  const [optionsError, setOptionsError] = useState("");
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
        setKinds(data.enabledKinds?.length ? data.enabledKinds : ["vehicle"]);
        setEfactura(data.efacturaEnabled ?? true);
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

  function toggleKind(kind: ResourceKind, on: boolean) {
    setKinds((current) => KINDS.map((k) => k.kind).filter((k) => (k === kind ? on : current.includes(k))));
  }

  async function saveOptions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (optionsBusy) return;
    setOptionsBusy(true);
    setOptionsNotice("");
    setOptionsError("");
    try {
      const data = await saveCompany({ enabledKinds: kinds, efacturaEnabled: efactura });
      if (!data.enabledKinds) throw new Error("Serviciul company rulează o versiune veche. Repornește backend-ul.");
      setKinds(data.enabledKinds);
      setEfactura(data.efacturaEnabled);
      setUpdatedAt(data.updatedAt);
      features.update({ enabledKinds: data.enabledKinds, efacturaEnabled: data.efacturaEnabled });
      setOptionsNotice("Opțiunile firmei au fost salvate. Meniul și formularele s-au actualizat.");
    } catch (e) {
      setOptionsError(err(e));
    } finally {
      setOptionsBusy(false);
    }
  }

  const optionsDirty =
    kinds.join(",") !== features.enabledKinds.join(",") || efactura !== features.efacturaEnabled;

  if (!loaded && !error)
    return (
      <section className="panel">
        <p>Se încarcă datele firmei…</p>
      </section>
    );

  return (
    <>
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

    <form className="panel" onSubmit={saveOptions}>
      <h2>Activitate</h2>
      <p>
        Ce închiriază firma. Doar tipurile bifate apar în meniu, în filtre și în formularele de
        rezervare; dacă lucrați cu un singur tip, selectoarele de tip dispar complet.
      </p>
      <fieldset className="option-list" disabled={!canWrite || optionsBusy}>
        <legend>Tipuri de resurse</legend>
        {KINDS.map(({ kind, hint }) => (
          <label key={kind} className="option-row">
            <input
              type="checkbox"
              checked={kinds.includes(kind)}
              disabled={kinds.length === 1 && kinds.includes(kind)}
              onChange={(e) => toggleKind(kind, e.target.checked)}
            />
            <span>
              <strong>{kindPlural[kind]}</strong>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="option-list" disabled={!canWrite || optionsBusy}>
        <legend>Module</legend>
        <label className="option-row">
          <input type="checkbox" checked={efactura} onChange={(e) => setEfactura(e.target.checked)} />
          <span>
            <strong>RO e-Factura (ANAF)</strong>
            <small>Conexiunea cu SPV și pagina eFactura cu facturile primite și trimise.</small>
          </span>
        </label>
      </fieldset>
      {optionsNotice && (
        <small className="company-lookup-status" role="status">
          {optionsNotice}
        </small>
      )}
      {optionsError && <p role="alert">{optionsError}</p>}
      {canWrite && (
        <div className="actions">
          <button disabled={optionsBusy || !optionsDirty}>
            {optionsBusy ? "Se salvează…" : "Salvează opțiunile"}
          </button>
        </div>
      )}
    </form>

    {features.efacturaEnabled && canViewEfactura && <EfacturaConnection canWrite={canWriteEfactura} />}
    </>
  );
}
