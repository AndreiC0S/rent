"use client";
import { useEffect, useState } from "react";
import { err } from "@/shared/lib/errors";
import {
  createTemplate,
  deleteTemplate,
  downloadTemplate,
  listTemplates,
  type DocTemplate,
} from "../api";
import { TemplateEditor } from "./TemplateEditor";

export function TemplatesPanel({
  canWrite,
  onNavigateToCompany,
}: {
  canWrite: boolean;
  onNavigateToCompany?: () => void;
}) {
  const [items, setItems] = useState<DocTemplate[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  async function load() {
    setError("");
    try {
      setItems(await listTemplates());
    } catch (e) {
      setError(err(e));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createNew(withFile: boolean) {
    if (busy) return;
    if (withFile && !file) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createTemplate(
        label || (file ? file.name.replace(/\.docx$/i, "") : "Template nou"),
        withFile && file ? file : undefined,
      );
      setLabel("");
      setFile(null);
      setNotice(withFile ? "Template încărcat." : "Template creat.");
      await load();
      setOpenId(created.id);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  if (openId != null) {
    return (
      <TemplateEditor
        templateId={openId}
        canWrite={canWrite}
        onBack={() => {
          setOpenId(null);
          void load();
        }}
        onNavigateToCompany={onNavigateToCompany}
      />
    );
  }

  return (
    <section className="panel">
      <div className="client-tools">
        <div>
          <h2>Lista template-uri</h2>
          <p>
            Creează un template, deschide-l și editează textul. Variabile:{" "}
            <code>{"{{client.name}}"}</code>, {"{{vehicle.plate}}"} etc.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void createNew(false)}
          >
            Creează un template nou
          </button>
        )}
      </div>
      {canWrite && (
        <form
          className="template-upload"
          onSubmit={(event) => {
            event.preventDefault();
            void createNew(true);
          }}
        >
          <div className="grid">
            <label>
              Denumire
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={120}
                placeholder="Contract închiriere"
              />
            </label>
            <label>
              Import .docx (opțional)
              <input
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <div className="actions">
            <button disabled={busy || !file}>Importă .docx</button>
          </div>
        </form>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="templates-table">
        <div className="templates-head">
          <span>Nume</span>
          <span>Versiune</span>
          <span>Variabile</span>
          <span>App</span>
          <span>Acțiuni</span>
        </div>
        {items.map((item) => (
          <article key={item.id} className="templates-row">
            <div>
              <h3>{item.label}</h3>
              <small>{item.originalName || "Editor intern"}</small>
            </div>
            <span>v{item.version ?? "—"}</span>
            <span>{item.variables.length}</span>
            <button
              type="button"
              className="text-link"
              onClick={() => setOpenId(item.id)}
            >
              Deschide
            </button>
            <div className="actions">
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  void downloadTemplate(
                    item.id,
                    item.originalName || `${item.label}.docx`,
                  ).catch((e) => setError(err(e)))
                }
              >
                Descarcă
              </button>
              {canWrite && (
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Ștergi template-ul „${item.label}”? Contractele existente rămân.`,
                      )
                    )
                      return;
                    void deleteTemplate(item.id)
                      .then(() => load())
                      .catch((e) => setError(err(e)));
                  }}
                >
                  Șterge
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!items.length && !error && <p>Nu există template-uri încă.</p>}
    </section>
  );
}
