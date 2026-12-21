"use client";
import { useEffect, useState } from "react";
import { money, peekCached, statuses } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import { getClient, getClientHistory } from "../api";
import type { Profile, Visit } from "../types";
import { kindNames } from "../types";
import { BankAccounts } from "./BankAccounts";
import { ProfileForm } from "./ProfileForm";

export function ClientFile({
  id,
  back,
  refresh,
  canWrite,
}: {
  id: number;
  back: () => void;
  refresh: () => void;
  canWrite: boolean;
}) {
  const [file, setFile] = useState<{ client: Profile; history: Visit[] } | null>(
    () => {
      const client = peekCached<Profile>(`/client/clients/${id}`);
      const history = peekCached<Visit[]>(`/client/clients/${id}/history`);
      return client && history ? { client, history } : null;
    },
  );
  const [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [editing, setEditing] = useState(false);
  useEffect(() => {
    let active = true;
    setError("");
    const cachedClient = peekCached<Profile>(`/client/clients/${id}`);
    const cachedHistory = peekCached<Visit[]>(`/client/clients/${id}/history`);
    if (cachedClient && cachedHistory) setFile({ client: cachedClient, history: cachedHistory });
    else setFile(null);
    Promise.all([getClient(id), getClientHistory(id)])
      .then(([client, history]) => {
        if (active) setFile({ client, history });
      })
      .catch((e) => {
        if (active) setError(err(e));
      });
    return () => {
      active = false;
    };
  }, [id, revision]);
  if (!file)
    return (
      <section className="panel">
        <p role="status">{error || "Se încarcă fișa…"}</p>
        {error && (
          <button onClick={() => setRevision((n) => n + 1)}>Reîncearcă</button>
        )}{" "}
        <button className="secondary" onClick={back}>
          Lista clienților
        </button>
      </section>
    );
  const { client, history } = file;
  if (editing)
    return (
      <ProfileForm
        client={client}
        cancel={() => setEditing(false)}
        done={() => {
          setEditing(false);
          setRevision((n) => n + 1);
          refresh();
        }}
      />
    );
  return (
    <>
      <section className="panel">
        <div className="client-tools">
          <div>
            <small>
              {client.kind ? kindNames[client.kind] : "Tip necompletat"}
            </small>
            <h2>{client.name}</h2>
          </div>
          <div className="actions">
            {canWrite && (
              <button onClick={() => setEditing(true)}>Editează fișa</button>
            )}
            <button className="secondary" onClick={back}>
              Lista clienților
            </button>
          </div>
        </div>
        <dl className="vehicle-specs">
          {(
            [
              ...(client.kind === "company"
                ? [
                    ["Denumire firmă", client.company],
                    ["CUI", client.identifier],
                  ]
                : [
                    ["Nume", client.surname],
                    ["Prenume", client.givenName],
                    ["CNP", client.identifier],
                  ]),
              ["Județ", client.county],
              ["Oraș", client.city],
              ["Stradă și număr", client.street],
              ["Telefon", client.phone],
              ["E-mail", client.email],
            ] as [string, string | null][]
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
      {canWrite && <BankAccounts clientId={id} initial={client.banks} />}
      <section className="panel">
        <h2>Istoric rezervări · {history.length}</h2>
        {history.map((b) => (
          <article key={b.id}>
            <div>
              <small>
                #{b.id} · {statuses[b.status]}
              </small>
              <h3>
                {[b.name || [b.make, b.model].filter(Boolean).join(" "), b.plate].filter(Boolean).join(" · ")}
              </h3>
              <p>
                {b.start} — {b.finish}
              </p>
              <small>
                {b.creatorEmail}{" "}
                {b.createdAt &&
                  "· " +
                    new Date(b.createdAt).toLocaleString("ro-RO", {
                      timeZone: "Europe/Bucharest",
                    })}
              </small>
            </div>
            <strong>{money(b.amount)}</strong>
          </article>
        ))}
        {!history.length && <p>Nicio rezervare asociată acestei fișe.</p>}
      </section>
      <AuditLogPanel
        entityType="client"
        entityId={id}
        title="Jurnal modificări"
        subtitle="Ce s-a schimbat la această fișă și cine a făcut modificarea."
      />
    </>
  );
}
