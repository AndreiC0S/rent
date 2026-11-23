"use client";
import { useState, type FormEvent } from "react";
import { err } from "@/shared/lib/errors";
import { addBankAccount } from "../api";
import type { Bank } from "../types";

export function BankAccounts({
  clientId,
  initial,
}: {
  clientId: number;
  initial: Bank[];
}) {
  const [banks, setBanks] = useState(initial),
    [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const iban = String(fields.get("iban")).replace(/\s+/g, "").toUpperCase();
    const bank = String(fields.get("bank")).trim(),
      currency = String(fields.get("currency")).trim().toUpperCase();
    setBusy(true);
    setError("");
    try {
      const { id } = await addBankAccount(clientId, { iban, bank, currency });
      setBanks((prev) => [...prev, { id, iban, bank, currency }]);
      setAdding(false);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Conturi bancare</h2>
      {!banks.length && <p>Niciun cont bancar înregistrat.</p>}
      {banks.map((b) => (
        <article key={b.id}>
          <div>
            <strong>{b.iban.match(/.{1,4}/g)?.join(" ")}</strong>
            <p>{[b.bank, b.currency].filter(Boolean).join(" · ")}</p>
          </div>
        </article>
      ))}
      {adding ? (
        <form onSubmit={save}>
          <div className="grid">
            <label>
              IBAN
              <input name="iban" maxLength={64} required autoComplete="off" />
            </label>
            <label>
              Bancă
              <input name="bank" maxLength={120} />
            </label>
            <label>
              Monedă
              <input
                name="currency"
                defaultValue="RON"
                pattern="[A-Za-z]{3}"
                required
                maxLength={3}
              />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button disabled={busy}>Salvează contul</button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setAdding(false)}
            >
              Renunță
            </button>
          </div>
        </form>
      ) : (
        <button
          className="secondary"
          onClick={() => {
            setError("");
            setAdding(true);
          }}
        >
          Adaugă cont bancar
        </button>
      )}
    </section>
  );
}
