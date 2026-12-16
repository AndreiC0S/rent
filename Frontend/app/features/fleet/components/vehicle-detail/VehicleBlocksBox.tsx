"use client";
import { useEffect, useState } from "react";
import type { VehicleBlock } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { listVehicleBlocks, createVehicleBlock, deleteVehicleBlock } from "../../api";

export function VehicleBlocksBox({ vehicleId, canWrite }: { vehicleId: number; canWrite: boolean }) {
  const [blocks, setBlocks] = useState<VehicleBlock[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function refresh() {
    return listVehicleBlocks(vehicleId).then(setBlocks);
  }

  useEffect(() => {
    let live = true;
    setLoaded(false);
    refresh().then(() => {
      if (live) setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [vehicleId]);

  function add() {
    if (busy || !from || !to) return;
    setBusy(true);
    setError("");
    createVehicleBlock({ vehicleId, from, to, reason: reason.trim() || undefined })
      .then(() => {
        setFrom("");
        setTo("");
        setReason("");
        return refresh();
      })
      .catch((e) => setError(err(e)))
      .finally(() => setBusy(false));
  }

  function remove(id: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    deleteVehicleBlock(id)
      .then(() => refresh())
      .catch((e) => setError(err(e)))
      .finally(() => setBusy(false));
  }

  return (
    <div className="vehicle-detail-box">
      <h3>Blocări programate</h3>
      {error && <p role="alert">{error}</p>}
      {loaded && !blocks.length && <p className="muted-note">Niciun interval blocat.</p>}
      {blocks.length > 0 && (
        <ul className="vehicle-detail-doc-list">
          {blocks.map((b) => (
            <li key={b.id}>
              <span>{b.from} — {b.to}{b.reason ? ` · ${b.reason}` : ""}</span>
              {canWrite && (
                <button type="button" className="secondary" disabled={busy} onClick={() => remove(b.id)}>
                  Șterge
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <div className="vehicle-block-form">
          <label>De la<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>Până la<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
          <label>Motiv<input type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <button type="button" disabled={busy || !from || !to} onClick={add}>Blochează interval</button>
        </div>
      )}
    </div>
  );
}
