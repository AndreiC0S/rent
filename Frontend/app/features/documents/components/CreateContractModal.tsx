"use client";
import { useEffect, useMemo, useState } from "react";
import type { Booking } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import {
  downloadContract,
  generateContract,
  previewContract,
  type ContractPreview,
  type DocTemplate,
  type TemplateVariable,
} from "../api";
import { bookingStatusLabels, formatDay } from "./contract-format";

const groupOrder = ["Client", "Vehicul", "Rezervare", "Contract", "Predare", "Companie"];

const REMEMBER_KEY = "rent:contract-defaults";
const remembered = (key: string) =>
  key.startsWith("company.") || key === "contract.deposit" || key.startsWith("reservation.") && key.endsWith("Location");

function readRemembered(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeRemembered(values: Record<string, string>) {
  const current = readRemembered();
  for (const [key, value] of Object.entries(values))
    if (remembered(key) && value.trim()) current[key] = value.trim();
  localStorage.setItem(REMEMBER_KEY, JSON.stringify(current));
}

type Step = 1 | 2 | 3;

export function CreateContractModal({
  templates,
  bookings,
  catalog,
  onClose,
  onCreated,
}: {
  templates: DocTemplate[];
  bookings: Booking[];
  catalog: TemplateVariable[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [step, setStep] = useState<Step>(1);
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("open");
  const [preview, setPreview] = useState<ContractPreview | null>(null);
  const [extras, setExtras] = useState<Record<string, string>>({});
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ id: number; label: string } | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  useEffect(() => {
    if (!templateId || !booking) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setLoadingPreview(true);
    setError("");
    previewContract({ templateId, bookingId: booking.id })
      .then((data) => {
        if (cancelled) return;
        setPreview(data);
        const stored = readRemembered();
        const next: Record<string, string> = {};
        for (const key of data.variables)
          next[key] = data.filled[key] ?? stored[key] ?? "";
        setExtras(next);
      })
      .catch((e) => !cancelled && setError(err(e)))
      .finally(() => !cancelled && setLoadingPreview(false));
    return () => {
      cancelled = true;
    };
  }, [templateId, booking]);

  const labelOf = useMemo(() => {
    const map = new Map(catalog.map((v) => [v.key, v]));
    return (key: string) => map.get(key);
  }, [catalog]);

  const visibleBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (status === "open" && !["confirmed", "active"].includes(b.status)) return false;
        if (status !== "open" && status !== "all" && b.status !== status) return false;
        if (!q) return true;
        return [`#${b.id}`, b.customer, b.make, b.model, b.plate]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.id - a.id);
  }, [bookings, search, status]);

  const groupedFields = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const key of preview?.variables || []) {
      const group = labelOf(key)?.group || "Altele";
      (groups[group] ||= []).push(key);
    }
    const rank = (group: string) => {
      const index = groupOrder.indexOf(group);
      return index < 0 ? groupOrder.length : index;
    };
    return Object.entries(groups).sort(([a], [b]) => rank(a) - rank(b));
  }, [preview, labelOf]);

  const template = templates.find((t) => t.id === templateId) || null;
  const emptyCount = preview?.variables.filter((k) => !extras[k]?.trim()).length ?? 0;

  async function runGenerate() {
    if (!templateId || !booking || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await generateContract({
        templateId,
        bookingId: booking.id,
        label: label || undefined,
        extras,
      });
      writeRemembered(extras);
      setCreated(result);
      onCreated();
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  const steps: { id: Step; title: string; hint: string }[] = [
    { id: 1, title: "Template", hint: template?.label || "Alege modelul" },
    { id: 2, title: "Rezervare", hint: booking ? `#${booking.id} · ${booking.customer}` : "Alege rezervarea" },
    { id: 3, title: "Verificare", hint: preview ? `${preview.variables.length} câmpuri` : "Date contract" },
  ];
  const canOpen = (id: Step) => id === 1 || (id === 2 && !!templateId) || (id === 3 && !!templateId && !!booking);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <section className="client-modal contract-modal" role="dialog" aria-modal="true" aria-labelledby="contract-modal-title">
        <div className="modal-title">
          <div>
            <small>Contract nou</small>
            <h2 id="contract-modal-title">{created ? "Contract generat" : "Creează contract"}</h2>
          </div>
          <button className="modal-close" aria-label="Închide" onClick={onClose} disabled={busy}>×</button>
        </div>

        {!created && (
          <ol className="wizard-steps">
            {steps.map((s) => (
              <li key={s.id} className={step === s.id ? "is-current" : s.id < step ? "is-done" : ""}>
                <button type="button" disabled={!canOpen(s.id)} onClick={() => setStep(s.id)}>
                  <b>{s.id < step ? "✓" : s.id}</b>
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.hint}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}

        {error && <p role="alert" className="wizard-error">{error}</p>}

        <div className="wizard-body">
          {created ? (
            <div className="wizard-success">
              <span aria-hidden="true">✓</span>
              <h3>{created.label}</h3>
              <p>Contractul a fost generat și apare în tabel.</p>
              <button onClick={() => void downloadContract(created.id, `${created.label}.docx`).catch((e) => setError(err(e)))}>
                Descarcă DOCX
              </button>
            </div>
          ) : step === 1 ? (
            <div className="flow-template-grid">
              {templates.map((t) => (
                <button
                  key={t.id}
                  className={`flow-template${t.id === templateId ? " is-selected" : ""}`}
                  onClick={() => {
                    setTemplateId(t.id);
                    setStep(booking ? 3 : 2);
                  }}
                >
                  <strong>{t.label}</strong>
                  <small>v{t.version ?? "—"} · {t.variables.length} variabile</small>
                </button>
              ))}
              {!templates.length && <p className="doc-muted">Nu există template-uri. Creează unul din pagina Template-uri.</p>}
            </div>
          ) : step === 2 ? (
            <>
              <div className="flow-filters">
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Caută după client, mașină, număr sau #id…"
                  aria-label="Caută rezervare"
                />
                <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
                  <option value="open">Active și confirmate</option>
                  <option value="all">Toate</option>
                  <option value="confirmed">Confirmate</option>
                  <option value="active">În desfășurare</option>
                  <option value="returned">Returnate</option>
                  <option value="cancelled">Anulate</option>
                </select>
              </div>
              <div className="flow-bookings">
                {visibleBookings.map((b) => (
                  <button
                    key={b.id}
                    className={`flow-booking${b.id === booking?.id ? " is-selected" : ""}`}
                    onClick={() => {
                      setBooking(b);
                      setLabel("");
                      setStep(3);
                    }}
                  >
                    <span className="flow-booking-id">#{b.id}</span>
                    <span>
                      <strong>{b.customer}</strong>
                      <small>{b.make} {b.model} · {b.plate}</small>
                    </span>
                    <span>
                      <strong>{formatDay(b.start)} – {formatDay(b.finish)}</strong>
                      <small>{b.pickupTime || "09:00"} – {b.returnTime || "09:00"}</small>
                    </span>
                    <span className={`status status-${b.status}`}>{bookingStatusLabels[b.status] || b.status}</span>
                    <span className="flow-amount">{Number(b.amount).toFixed(2)} lei</span>
                  </button>
                ))}
                {!visibleBookings.length && <p className="doc-muted">Nicio rezervare găsită.</p>}
              </div>
            </>
          ) : loadingPreview || !preview ? (
            <p className="doc-muted">Se preiau datele rezervării…</p>
          ) : (
            <div className="flow-review">
              <p className="flow-legend">
                <span className="is-system">Din sistem</span>
                <span className="is-edited">Modificat</span>
                <span className="is-empty">De completat</span>
                Poți modifica orice valoare înainte de generare.
              </p>
              {groupedFields.map(([group, keys]) => (
                <section key={group} className="flow-field-group">
                  <h4>{group}</h4>
                  <div className="flow-fields">
                    {keys.map((key) => {
                      const value = extras[key] ?? "";
                      const system = preview.filled[key];
                      const state = !value.trim()
                        ? "is-empty"
                        : system != null && value !== system
                          ? "is-edited"
                          : system != null
                            ? "is-system"
                            : "is-manual";
                      return (
                        <label key={key} className={`flow-field ${state}`}>
                          <span>
                            {labelOf(key)?.label || key}
                            {state === "is-edited" && (
                              <button
                                type="button"
                                className="text-action"
                                onClick={() => setExtras((c) => ({ ...c, [key]: system }))}
                              >
                                Resetează
                              </button>
                            )}
                          </span>
                          <input
                            value={value}
                            onChange={(e) => setExtras((c) => ({ ...c, [key]: e.target.value }))}
                            placeholder={`{{${key}}}`}
                            maxLength={500}
                          />
                        </label>
                      );
                    })}
                  </div>
                </section>
              ))}
              <label>
                Denumire contract
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  maxLength={180}
                  placeholder={`${template?.label || "Contract"} · ${booking?.customer ?? ""}`}
                />
              </label>
            </div>
          )}
        </div>

        <div className="modal-actions wizard-actions">
          {created ? (
            <button onClick={onClose}>Gata</button>
          ) : (
            <>
              {step === 3 && emptyCount > 0 && (
                <span className="flow-hint">{emptyCount} câmpuri goale rămân necompletate</span>
              )}
              <button className="secondary" onClick={() => (step === 1 ? onClose() : setStep((step - 1) as Step))} disabled={busy}>
                {step === 1 ? "Anulează" : "Înapoi"}
              </button>
              {step < 3 ? (
                <button disabled={!canOpen((step + 1) as Step)} onClick={() => setStep((step + 1) as Step)}>
                  Continuă
                </button>
              ) : (
                <button disabled={busy || loadingPreview || !preview} onClick={() => void runGenerate()}>
                  {busy ? "Se generează…" : "Generează contract"}
                </button>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
