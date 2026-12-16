"use client";
import { useState, type MouseEvent } from "react";
import { damageCodes, type DamagePoint } from "@/shared/api";

const CODES = Object.keys(damageCodes);

export function CarDamageDiagram({
  points,
  onChange,
  referencePoints,
  readOnly,
}: {
  points: DamagePoint[];
  onChange?: (points: DamagePoint[]) => void;
  referencePoints?: DamagePoint[];
  readOnly?: boolean;
}) {
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [pendingCode, setPendingCode] = useState(CODES[0]);
  const [pendingNote, setPendingNote] = useState("");

  function handleClick(e: MouseEvent<SVGSVGElement>) {
    if (readOnly || !onChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setPending({ x, y });
    setPendingCode(CODES[0]);
    setPendingNote("");
  }

  function confirmPending() {
    if (!pending || !onChange) return;
    onChange([...points, { x: pending.x, y: pending.y, code: pendingCode, note: pendingNote.trim() || undefined }]);
    setPending(null);
  }

  function removePoint(index: number) {
    if (!onChange) return;
    onChange(points.filter((_, i) => i !== index));
  }

  return (
    <div className="damage-diagram">
      <div className="car-outline-wrap">
        <img className="car-outline-bg" src="/car-cutout.svg" alt="" aria-hidden="true" />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={`car-outline-overlay${readOnly || !onChange ? "" : " is-editable"}`}
          onClick={handleClick}
          role="img"
          aria-label="Schemă vehicul pentru marcarea daunelor"
        >
          {referencePoints?.map((p, i) => (
            <g className="damage-point is-reference" key={`ref${i}`}>
              <circle cx={p.x} cy={p.y} r="2.2" />
              <text x={p.x} y={p.y + 0.8}>{p.code}</text>
            </g>
          ))}
          {points.map((p, i) => (
            <g
              className={`damage-point${readOnly || !onChange ? "" : " is-removable"}`}
              key={i}
              onClick={(e) => {
                if (readOnly || !onChange) return;
                e.stopPropagation();
                removePoint(i);
              }}
            >
              <circle cx={p.x} cy={p.y} r="2.4" />
              <text x={p.x} y={p.y + 0.8}>{p.code}</text>
            </g>
          ))}
          {pending && <circle className="damage-point-pending" cx={pending.x} cy={pending.y} r="2.4" />}
        </svg>
      </div>

      {!readOnly && onChange && (
        <>
          <p className="damage-diagram-hint">
            Click pe schemă pentru a marca o daună. Click pe un punct existent pentru a-l șterge.
          </p>
          {pending && (
            <div className="damage-point-form">
              <label>
                Tip daună
                <select value={pendingCode} onChange={(e) => setPendingCode(e.target.value)}>
                  {CODES.map((code) => (
                    <option key={code} value={code}>{code} — {damageCodes[code]}</option>
                  ))}
                </select>
              </label>
              <label>
                Notă (opțional)
                <input
                  type="text"
                  maxLength={200}
                  value={pendingNote}
                  onChange={(e) => setPendingNote(e.target.value)}
                />
              </label>
              <div className="damage-point-form-actions">
                <button type="button" onClick={confirmPending}>Adaugă punctul</button>
                <button type="button" className="secondary" onClick={() => setPending(null)}>Renunță</button>
              </div>
            </div>
          )}
          {points.length > 0 && (
            <ul className="damage-point-list">
              {points.map((p, i) => (
                <li key={i}>
                  <strong>{p.code}</strong> — {damageCodes[p.code] || p.code}
                  {p.note ? ` · ${p.note}` : ""}
                  <button type="button" className="secondary" onClick={() => removePoint(i)}>Șterge</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <ul className="damage-diagram-legend">
        {CODES.map((code) => (
          <li key={code}><strong>{code}</strong> {damageCodes[code]}</li>
        ))}
      </ul>
    </div>
  );
}
