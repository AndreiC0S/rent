"use client";
import { useEffect, useMemo, useState } from "react";
import type { Booking } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { listBookings } from "@/features/bookings/api";
import {
  deleteContract,
  downloadContract,
  listContracts,
  listTemplates,
  listVariables,
  type DocTemplate,
  type GeneratedContract,
  type TemplateVariable,
} from "../api";
import { CreateContractModal } from "./CreateContractModal";
import { formatDay } from "./contract-format";
import "../editor/editor.css";

type Row = {
  contract: GeneratedContract;
  customer: string;
  vehicle: string;
  plate: string;
  period: string;
};

export function ContractsPanel({ canWrite }: { canWrite: boolean }) {
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [contracts, setContracts] = useState<GeneratedContract[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [catalog, setCatalog] = useState<TemplateVariable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [templateFilter, setTemplateFilter] = useState("all");
  const [creating, setCreating] = useState(false);

  async function refreshLists() {
    const [t, c, b, v] = await Promise.all([
      listTemplates(),
      listContracts(),
      listBookings().catch(() => [] as Booking[]),
      listVariables().catch(() => ({ variables: [] as TemplateVariable[] })),
    ]);
    setTemplates(t);
    setContracts(c);
    setBookings(b);
    setCatalog(v.variables);
  }

  useEffect(() => {
    void refreshLists()
      .catch((e) => setError(err(e)))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo<Row[]>(() => {
    const byId = new Map(bookings.map((b) => [b.id, b]));
    return contracts.map((contract) => {
      const booking = contract.bookingId ? byId.get(contract.bookingId) : undefined;
      const x = contract.extras || {};
      return {
        contract,
        customer: booking?.customer || x["client.name"] || "—",
        vehicle: booking ? `${booking.make} ${booking.model}` : [x["vehicle.make"], x["vehicle.model"]].filter(Boolean).join(" ") || "—",
        plate: booking?.plate || x["vehicle.plate"] || "",
        period: booking
          ? `${formatDay(booking.start)} – ${formatDay(booking.finish)}`
          : x["reservation.startDate"] ? `${x["reservation.startDate"]} – ${x["reservation.endDate"] ?? ""}` : "—",
      };
    });
  }, [contracts, bookings]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ contract, customer, vehicle, plate }) => {
      if (templateFilter !== "all" && String(contract.templateId) !== templateFilter) return false;
      if (!q) return true;
      return [contract.label, contract.templateLabel, customer, vehicle, plate, contract.bookingId ? `#${contract.bookingId}` : ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, templateFilter]);

  function remove(item: GeneratedContract) {
    if (!window.confirm(`Ștergi contractul „${item.label}”?`)) return;
    void deleteContract(item.id)
      .then(() => refreshLists())
      .catch((e) => setError(err(e)));
  }

  return (
    <>
      <section className="panel contracts-panel">
        <div className="panel-title">
          <div>
            <h2>Toate contractele</h2>
            <p>{contracts.length} {contracts.length === 1 ? "contract generat" : "contracte generate"}</p>
          </div>
          {canWrite && (
            <button onClick={() => setCreating(true)} disabled={loading}>
              <span aria-hidden="true">+</span> Creează contract
            </button>
          )}
        </div>

        <div className="contracts-filters">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Caută după contract, client, mașină sau #rezervare…"
            aria-label="Caută contract"
          />
          <select value={templateFilter} onChange={(e) => setTemplateFilter(e.target.value)} aria-label="Template">
            <option value="all">Toate template-urile</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>

        {error && <p role="alert">{error}</p>}

        <div className="contracts-table" role="table" aria-label="Contracte">
          <div className="contracts-head" role="row">
            <span role="columnheader">Contract</span>
            <span role="columnheader">Client</span>
            <span role="columnheader">Vehicul</span>
            <span role="columnheader">Perioadă</span>
            <span role="columnheader">Creat la</span>
            <span role="columnheader" aria-label="Acțiuni" />
          </div>
          {visibleRows.map(({ contract, customer, vehicle, plate, period }) => (
            <div className="contracts-row" role="row" key={contract.id}>
              <span role="cell" className="contracts-main">
                <strong>{contract.label}</strong>
                <small>
                  {contract.templateLabel} · v{contract.version}
                  {contract.bookingId ? ` · Rezervare #${contract.bookingId}` : ""}
                </small>
              </span>
              <span role="cell"><strong>{customer}</strong></span>
              <span role="cell">
                <strong>{vehicle}</strong>
                {plate && <span className="plate-inline">{plate}</span>}
              </span>
              <span role="cell">{period}</span>
              <span role="cell" className="contracts-date">
                {new Date(contract.createdAt).toLocaleString("ro-RO", {
                  timeZone: "Europe/Bucharest",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span role="cell" className="contracts-actions">
                <button
                  className="secondary"
                  onClick={() => void downloadContract(contract.id, `${contract.label}.docx`).catch((e) => setError(err(e)))}
                >
                  Descarcă
                </button>
                {canWrite && (
                  <button className="danger-button" onClick={() => remove(contract)}>
                    Șterge
                  </button>
                )}
              </span>
            </div>
          ))}
          {loading && <p className="contracts-empty">Se încarcă contractele…</p>}
          {!loading && !visibleRows.length && (
            <div className="contracts-empty">
              <strong>{contracts.length ? "Niciun contract nu corespunde filtrelor." : "Nu există încă niciun contract."}</strong>
              {!contracts.length && canWrite && (
                <>
                  <p>Generează primul contract dintr-o rezervare existentă.</p>
                  <button onClick={() => setCreating(true)}>
                    <span aria-hidden="true">+</span> Creează contract
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {creating && (
        <CreateContractModal
          templates={templates}
          bookings={bookings}
          catalog={catalog}
          onClose={() => setCreating(false)}
          onCreated={() => void refreshLists().catch((e) => setError(err(e)))}
        />
      )}
    </>
  );
}
