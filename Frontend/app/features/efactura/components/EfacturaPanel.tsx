"use client";
import { useEffect, useState } from "react";
import { invalidateApiCache, type Page } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { downloadEfacturaFile, getEfacturaSettings, listEfacturaInvoices, syncEfactura } from "../api";
import { environmentLabels, type EfacturaInvoice, type EfacturaSettings, type SyncResult } from "../types";
import { TestInvoiceCard } from "./TestInvoiceCard";
import "./efactura.css";

const PAGE_SIZE = 20;
const SYNC_DAYS = [7, 15, 30, 60];
const dateTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("ro-RO", {
        timeZone: "Europe/Bucharest",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const date = (value: string | null) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString("ro-RO") : "—";
const money = (value: string | null, currency: string | null) =>
  value == null
    ? "—"
    : `${Number(value).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency || ""}`.trim();

/** Facturile din SPV. Conexiunea cu ANAF se configurează din pagina Companie. */
export function EfacturaPanel({ canWrite, openCompany }: { canWrite: boolean; openCompany?: () => void }) {
  const [settings, setSettings] = useState<EfacturaSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [days, setDays] = useState(30);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [direction, setDirection] = useState<"" | "received" | "sent">("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [invoices, setInvoices] = useState<Page<EfacturaInvoice> | null>(null);
  const [listError, setListError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    getEfacturaSettings()
      .then((data) => live && setSettings(data))
      .catch((e) => live && setError(err(e)));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!settings) return;
    let live = true;
    setListError("");
    listEfacturaInvoices({ direction: direction || undefined, q: query, page, pageSize: PAGE_SIZE })
      .then((data) => live && setInvoices(data))
      .catch((e) => live && setListError(err(e)));
    return () => {
      live = false;
    };
  }, [settings?.environment, direction, query, page, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sync() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setSyncResult(await syncEfactura(days));
      invalidateApiCache("/efactura/");
      getEfacturaSettings().then(setSettings).catch(() => {});
      setReload((n) => n + 1);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  if (!settings)
    return (
      <section className="panel">
        {error ? <p role="alert">{error}</p> : <p>Se încarcă facturile…</p>}
      </section>
    );

  const env = settings.environment;

  return (
    <>
      {!settings.connected && (
        <div className="alert-banner" role="status">
          <span className="alert-dot" aria-hidden="true" />
          <span>Aplicația nu este conectată la ANAF. Conexiunea se configurează din pagina Companie.</span>
          {openCompany && (
            <button type="button" className="text-action" onClick={openCompany}>
              Deschide Companie
            </button>
          )}
        </div>
      )}
      <section className="panel efactura-panel">
        <div className="panel-title">
          <div>
            <h2>Facturi {env === "test" && <span className="status status-service">Mediu de test</span>}</h2>
            <p className="muted-note">
              CIF {settings.effectiveCif || "necompletat"} · ultima preluare: {dateTime(settings.lastSyncAt)}
            </p>
          </div>
          {canWrite && (
            <div className="actions">
              <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Interval">
                {SYNC_DAYS.map((d) => (
                  <option key={d} value={d}>Ultimele {d} zile</option>
                ))}
              </select>
              <button disabled={busy || !settings.connected} onClick={() => void sync()}>
                {busy ? "Se preiau facturile…" : "Preia din SPV"}
              </button>
            </div>
          )}
        </div>

        {syncResult && (
          <div className="efactura-sync-result" role="status">
            {syncResult.imported} facturi noi preluate ({environmentLabels[syncResult.environment]}) ·{" "}
            {syncResult.alreadyImported} existau deja · {syncResult.messages} mesaje în SPV în ultimele{" "}
            {syncResult.days} zile
            {!!syncResult.types?.length && (
              <small className="muted-note">
                {" "}({syncResult.types.map((t) => `${t.type.toLowerCase()}: ${t.count}`).join(" · ")})
              </small>
            )}
            {!!syncResult.rejected?.length && (
              <details open>
                <summary>{syncResult.rejected.length} încărcări respinse de ANAF (ERORI FACTURA)</summary>
                <ul>
                  {syncResult.rejected.map((r) => (
                    <li key={r.id}>
                      <strong>
                        {r.uploadId ? `Index ${r.uploadId}` : `Mesaj ${r.id}`} · {dateTime(r.date)}
                      </strong>
                      {r.errors.length ? (
                        <ul>
                          {r.errors.map((e, i) => (
                            <li key={i}>{e}</li>
                          ))}
                        </ul>
                      ) : (
                        <div>{r.details}</div>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {syncResult.failed > 0 && (
              <details>
                <summary>{syncResult.failed} nu au putut fi preluate</summary>
                <ul>
                  {syncResult.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}

        {canWrite && env === "test" && settings.connected && <TestInvoiceCard onProcessed={() => void sync()} />}

        <div className="efactura-filters">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Caută după număr, furnizor, client sau CIF…"
            aria-label="Caută factură"
          />
          <select
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value as typeof direction);
              setPage(1);
            }}
            aria-label="Tip"
          >
            <option value="">Primite și trimise</option>
            <option value="received">Primite</option>
            <option value="sent">Trimise</option>
          </select>
        </div>

        {error && <p role="alert">{error}</p>}
        {listError && <p role="alert">{listError}</p>}

        <div className="efactura-table" role="table" aria-label="Facturi eFactura">
          <div className="efactura-head" role="row">
            <span role="columnheader">Factură</span>
            <span role="columnheader">Partener</span>
            <span role="columnheader">Scadență</span>
            <span role="columnheader">Total</span>
            <span role="columnheader" aria-label="Acțiuni" />
          </div>
          {invoices?.items.map((invoice) => {
            const received = invoice.direction === "received";
            const partner = received ? invoice.supplierName : invoice.customerName;
            const partnerCif = received ? invoice.supplierCif : invoice.customerCif;
            return (
              <div className="efactura-row" role="row" key={invoice.id}>
                <span role="cell" className="efactura-main">
                  <strong>
                    {invoice.number || `Mesaj ${invoice.anafMessageId}`}
                    {invoice.documentType === "credit_note" && " (storno)"}
                  </strong>
                  <small>
                    {received ? "Primită" : "Trimisă"} · emisă {date(invoice.issueDate)}
                  </small>
                </span>
                <span role="cell" className="efactura-main">
                  <strong>{partner || "—"}</strong>
                  <small>{partnerCif || ""}</small>
                </span>
                <span role="cell" className="efactura-date">{date(invoice.dueDate)}</span>
                <span role="cell" className="efactura-main">
                  <strong>{money(invoice.totalAmount, invoice.currency)}</strong>
                  <small>TVA {money(invoice.vatAmount, invoice.currency)}</small>
                </span>
                <span role="cell" className="efactura-actions">
                  <button
                    className="secondary"
                    onClick={() => void downloadEfacturaFile(invoice, "pdf").catch((e) => setListError(err(e)))}
                  >
                    PDF
                  </button>
                  <button
                    className="secondary"
                    onClick={() => void downloadEfacturaFile(invoice, "xml").catch((e) => setListError(err(e)))}
                  >
                    XML
                  </button>
                </span>
              </div>
            );
          })}
          {!invoices && !listError && <p className="efactura-empty">Se încarcă facturile…</p>}
          {invoices && !invoices.items.length && (
            <div className="efactura-empty">
              <strong>
                {query || direction
                  ? "Nicio factură nu corespunde filtrelor."
                  : `Nu există facturi preluate în mediul ${environmentLabels[env].toLowerCase()}.`}
              </strong>
              {!query && !direction && (
                <p>
                  {settings.connected
                    ? "Apasă „Preia din SPV” pentru a descărca facturile."
                    : "Conectează mai întâi aplicația la ANAF."}
                </p>
              )}
            </div>
          )}
        </div>

        {invoices && invoices.pages > 1 && (
          <div className="pager">
            <button className="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
              Înapoi
            </button>
            <span>
              Pagina {invoices.page} din {invoices.pages} · {invoices.total} facturi
            </span>
            <button className="secondary" disabled={page >= invoices.pages} onClick={() => setPage((n) => n + 1)}>
              Înainte
            </button>
          </div>
        )}
      </section>
    </>
  );
}
