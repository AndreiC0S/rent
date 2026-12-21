"use client";
import { useState, type FormEvent } from "react";
import { err } from "@/shared/lib/errors";
import { getUploadStatus, sendTestInvoice, type TestInvoiceResult, type UploadStatus } from "../api";

const COUNTIES: [string, string][] = [
  ["AB", "Alba"], ["AR", "Arad"], ["AG", "Argeș"], ["BC", "Bacău"], ["BH", "Bihor"], ["BN", "Bistrița-Năsăud"],
  ["BT", "Botoșani"], ["BV", "Brașov"], ["BR", "Brăila"], ["B", "București"], ["BZ", "Buzău"], ["CS", "Caraș-Severin"],
  ["CL", "Călărași"], ["CJ", "Cluj"], ["CT", "Constanța"], ["CV", "Covasna"], ["DB", "Dâmbovița"], ["DJ", "Dolj"],
  ["GL", "Galați"], ["GR", "Giurgiu"], ["GJ", "Gorj"], ["HR", "Harghita"], ["HD", "Hunedoara"], ["IL", "Ialomița"],
  ["IS", "Iași"], ["IF", "Ilfov"], ["MM", "Maramureș"], ["MH", "Mehedinți"], ["MS", "Mureș"], ["NT", "Neamț"],
  ["OT", "Olt"], ["PH", "Prahova"], ["SM", "Satu Mare"], ["SJ", "Sălaj"], ["SB", "Sibiu"], ["SV", "Suceava"],
  ["TR", "Teleorman"], ["TM", "Timiș"], ["TL", "Tulcea"], ["VS", "Vaslui"], ["VL", "Vâlcea"], ["VN", "Vrancea"],
];
const STATES: Record<string, string> = {
  ok: "Procesată de ANAF. Se preia acum în listă.",
  nok: "Respinsă de ANAF. Detaliile sunt în mesajul de erori din SPV.",
  "in prelucrare": "În prelucrare la ANAF. Mai verifică peste câteva secunde.",
};

/** Pune o factură în SPV-ul de test: firma e vânzător și cumpărător, o linie, validată la ANAF înainte de încărcare. */
export function TestInvoiceCard({ onProcessed }: { onProcessed: () => void }) {
  const [form, setForm] = useState({ county: "RO-B", city: "SECTOR1", street: "", vatPayer: true, description: "", price: "100" });
  const [busy, setBusy] = useState<"" | "send" | "status">("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState<TestInvoiceResult | null>(null);
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const bucharest = form.county === "RO-B";

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy("send");
    setError("");
    setStatus(null);
    try {
      setSent(
        await sendTestInvoice({
          county: form.county,
          city: form.city,
          street: form.street,
          vatPayer: form.vatPayer,
          description: form.description || undefined,
          price: Number(form.price.replace(",", ".")),
        }),
      );
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy("");
    }
  }

  async function check() {
    if (!sent || busy) return;
    setBusy("status");
    setError("");
    try {
      const s = await getUploadStatus(sent.uploadIndex);
      setStatus(s);
      if (s.state === "ok") onProcessed();
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy("");
    }
  }

  return (
    <details className="efactura-help">
      <summary>Trimite o factură de test în SPV</summary>
      <p className="muted-note">
        Doar în mediul de test ANAF, fără efect fiscal. Factura are firma ta ca furnizor și ca client (datele din
        Companie) și o singură linie. Înainte de încărcare e verificată la serviciul oficial de validare ANAF.
      </p>
      <form onSubmit={send}>
        <div className="grid">
          <label>
            Județ
            <select
              value={form.county}
              onChange={(e) => {
                const county = e.target.value;
                setForm((f) => ({ ...f, county, city: county === "RO-B" ? "SECTOR1" : f.city.startsWith("SECTOR") ? "" : f.city }));
              }}
            >
              {COUNTIES.map(([code, label]) => (
                <option key={code} value={`RO-${code}`}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            {bucharest ? "Sector" : "Localitate"}
            {bucharest ? (
              <select value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={`SECTOR${n}`}>Sectorul {n}</option>
                ))}
              </select>
            ) : (
              <input required maxLength={100} value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
            )}
          </label>
          <label>
            Stradă și număr
            <input required maxLength={150} value={form.street} onChange={(e) => setForm((f) => ({ ...f, street: e.target.value }))} />
          </label>
          <label>
            Descriere
            <input
              maxLength={200}
              placeholder="Servicii de închiriere (test)"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </label>
          <label>
            Preț fără TVA (RON)
            <input
              required
              inputMode="decimal"
              pattern="\d{1,7}([.,]\d{1,2})?"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={form.vatPayer} onChange={(e) => setForm((f) => ({ ...f, vatPayer: e.target.checked }))} />
            Firma e plătitoare de TVA (21%)
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button disabled={busy !== ""}>{busy === "send" ? "Se validează și se trimite…" : "Trimite factura de test"}</button>
          {sent && (
            <button type="button" className="secondary" disabled={busy !== ""} onClick={() => void check()}>
              {busy === "status" ? "Se verifică…" : "Verifică starea la ANAF"}
            </button>
          )}
        </div>
      </form>
      {sent && (
        <div className="efactura-sync-result" role="status">
          Factura {sent.number} ({sent.total.toFixed(2)} RON) a fost încărcată · index de încărcare {sent.uploadIndex}.
          {status ? (
            <>
              {" "}
              {STATES[status.state] ?? `Stare: ${status.state}.`}
              {status.errors.length > 0 && <> {status.errors.join(" ")}</>}
            </>
          ) : (
            " ANAF o procesează de obicei în câteva minute."
          )}
        </div>
      )}
    </details>
  );
}
