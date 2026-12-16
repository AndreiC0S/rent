import { useEffect, useState } from "react";
import { err } from "@/shared/lib/errors";
import {
  deleteContract,
  downloadContract,
  generateContract,
  listContracts,
  listTemplates,
  type DocTemplate,
  type GeneratedContract,
} from "@/features/documents/api";

export function BookingDocumentsTab({ bookingId, canWrite }: { bookingId: number; canWrite: boolean }) {
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [contracts, setContracts] = useState<GeneratedContract[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  function refresh() {
    return Promise.all([listTemplates(), listContracts({ bookingId })]).then(([t, c]) => {
      setTemplates(t);
      setContracts(c);
    });
  }

  useEffect(() => {
    let live = true;
    setLoading(true);
    refresh()
      .catch((e) => {
        if (live) setError(err(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [bookingId]);

  function generate() {
    if (!templateId || generating) return;
    setGenerating(true);
    setError("");
    generateContract({ templateId: Number(templateId), bookingId })
      .then(() => refresh())
      .catch((e) => setError(err(e)))
      .finally(() => setGenerating(false));
  }

  function remove(item: GeneratedContract) {
    if (!window.confirm(`Ștergi documentul „${item.label}”?`)) return;
    void deleteContract(item.id)
      .then(() => refresh())
      .catch((e) => setError(err(e)));
  }

  return (
    <div className="booking-detail-documents">
      <h3>Documente generate</h3>
      {error && <p role="alert">{error}</p>}
      {loading && <p>Se încarcă documentele…</p>}
      {!loading && contracts.map((c) => (
        <article key={c.id}>
          <div>
            <h3>{c.label}</h3>
            <small>{c.templateLabel} · v{c.version}</small>
          </div>
          <div className="actions">
            <button className="secondary" onClick={() => void downloadContract(c.id, `${c.label}.docx`).catch((e) => setError(err(e)))}>
              Descarcă
            </button>
            {canWrite && (
              <button className="danger-button" onClick={() => remove(c)}>Șterge</button>
            )}
          </div>
        </article>
      ))}
      {!loading && !contracts.length && <p>Niciun document generat pentru acest contract.</p>}

      {canWrite && (
        <div className="vehicle-detail-box">
          <h3>Generează document nou</h3>
          <label>
            Template
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">— Alege un template —</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </label>
          <button disabled={!templateId || generating} onClick={generate}>
            {generating ? "Se generează…" : "Generează document"}
          </button>
        </div>
      )}
    </div>
  );
}
