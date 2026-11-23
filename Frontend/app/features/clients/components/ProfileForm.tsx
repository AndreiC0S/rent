"use client";
import { useState, type FormEvent } from "react";
import type { ClientKind } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { saveClient } from "../api";
import type { Profile } from "../types";

export function ProfileForm({
  client,
  done,
  cancel,
}: {
  client?: Profile;
  done: (id: number) => void;
  cancel: () => void;
}) {
  const [kind, setKind] = useState<ClientKind>(client?.kind || "individual");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await saveClient(client?.id, payload);
      done(result.id);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>{client ? "Editează fișa clientului" : "Client nou"}</h2>
      <div className="grid">
        <label>
          Tip client
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as ClientKind)}
          >
            <option value="individual">Persoană fizică</option>
            <option value="company">Persoană juridică</option>
          </select>
        </label>
        {kind === "individual" ? (
          <>
            <label>
              Nume
              <input
                name="surname"
                required
                maxLength={120}
                defaultValue={client?.surname || ""}
              />
            </label>
            <label>
              Prenume
              <input
                name="givenName"
                required
                maxLength={120}
                defaultValue={client?.givenName || ""}
              />
            </label>
          </>
        ) : (
          <label>
            Denumire firmă
            <input
              name="company"
              required
              maxLength={254}
              defaultValue={client?.company || ""}
            />
          </label>
        )}
        <label key={kind}>
          {kind === "individual" ? "CNP" : "CUI"}
          <input
            name="identifier"
            autoComplete="off"
            defaultValue={client?.kind === kind ? client.identifier || "" : ""}
            maxLength={kind === "individual" ? 13 : 12}
            pattern={
              kind === "individual" ? "[0-9]{13}" : "([Rr][Oo])?[0-9]{2,10}"
            }
          />
        </label>
      </div>
      {client && !client.kind && <p>Nume înregistrat anterior: {client.name}</p>}
      <h3>Contact și adresă</h3>
      <div className="grid">
        <label>
          E-mail
          <input
            name="email"
            type="email"
            maxLength={254}
            defaultValue={client?.email || ""}
          />
        </label>
        <label>
          Telefon
          <input
            name="phone"
            type="tel"
            maxLength={40}
            defaultValue={client?.phone || ""}
          />
        </label>
        <label>
          Județ
          <input
            name="county"
            maxLength={120}
            defaultValue={client?.county || ""}
          />
        </label>
        <label>
          Oraș
          <input name="city" maxLength={120} defaultValue={client?.city || ""} />
        </label>
        <label>
          Stradă și număr
          <input
            name="street"
            maxLength={254}
            defaultValue={client?.street || ""}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button disabled={busy}>Salvează fișa</button>
        <button
          className="secondary"
          type="button"
          disabled={busy}
          onClick={cancel}
        >
          Renunță
        </button>
      </div>
    </form>
  );
}
