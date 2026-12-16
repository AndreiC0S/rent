"use client";
import { useEffect, useState } from "react";
import { invalidateApiCache, type Actor } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import {
  listPasswordRequests,
  passwordRequestStatusClass,
  passwordRequestStatusLabels,
  resolvePasswordRequest,
  type PasswordRequest,
} from "../api";

const dateTime = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleString("ro-RO", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

/** Cererile de schimbare a parolei, pentru cei cu `passwords.manage`. */
export function PasswordRequestsPanel({
  user,
  busy,
  reload,
  onRun,
}: {
  user: Actor;
  busy: boolean;
  reload: number;
  onRun: (
    action: () => Promise<unknown>,
    message: string,
    after?: () => void,
  ) => void;
}) {
  const [requests, setRequests] = useState<PasswordRequest[] | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    invalidateApiCache("/users/password-requests");
    listPasswordRequests()
      .then((rows) => !cancelled && setRequests(rows))
      .catch((e) => !cancelled && setLoadError(err(e)));
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const pending = requests?.filter((r) => r.status === "pending") ?? [];
  const history = requests?.filter((r) => r.status !== "pending") ?? [];

  return (
    <>
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>În așteptare</h2>
            <p className="muted-note">
              La aprobare, utilizatorul își poate seta parola nouă din contul lui,
              în următoarele 24 de ore.
            </p>
          </div>
          {pending.length > 0 && <span className="chart-period">{pending.length}</span>}
        </div>
        {loadError && <p className="warn">{loadError}</p>}
        {!requests && !loadError && <p className="muted-note">Se încarcă…</p>}
        {requests && pending.length === 0 && (
          <div className="empty-state">
            <span aria-hidden="true">✓</span>
            <p>Nicio cerere în așteptare.</p>
          </div>
        )}
        {pending.map((request) => (
          <PendingRow
            key={request.id}
            request={request}
            isOwn={request.userId === user.id && user.role !== "master"}
            busy={busy}
            onResolve={(action, note) =>
              onRun(
                () => resolvePasswordRequest(request.id, action, note),
                action === "approve"
                  ? `Cererea lui ${request.userEmail} a fost aprobată.`
                  : `Cererea lui ${request.userEmail} a fost respinsă.`,
              )
            }
          />
        ))}
      </section>

      {history.length > 0 && (
        <section className="panel">
          <h2>Istoric</h2>
          {history.map((request) => (
            <article key={request.id} className="pw-history-row">
              <div>
                <h3>{request.userEmail}</h3>
                <small>„{request.reason}”</small>
                {request.resolvedByEmail && (
                  <small>
                    {passwordRequestStatusLabels[request.status]} de{" "}
                    {request.resolvedByEmail}, {dateTime(request.resolvedAt)}
                    {request.resolverNote ? ` — „${request.resolverNote}”` : ""}
                  </small>
                )}
              </div>
              <div className="pw-history-meta">
                <span className={`status ${passwordRequestStatusClass[request.status]}`}>
                  {passwordRequestStatusLabels[request.status]}
                </span>
                <small>{dateTime(request.createdAt)}</small>
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}

function PendingRow({
  request,
  isOwn,
  busy,
  onResolve,
}: {
  request: PasswordRequest;
  isOwn: boolean;
  busy: boolean;
  onResolve: (action: "approve" | "reject", note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <article className="pw-pending-row">
      <div className="pw-pending-main">
        <div className="pw-request-head">
          <h3>{request.userEmail}</h3>
          <small>{dateTime(request.createdAt)}</small>
        </div>
        <p className="pw-request-reason">„{request.reason}”</p>
      </div>
      {isOwn ? (
        <p className="muted-note">Este cererea ta — trebuie aprobată de alt administrator.</p>
      ) : (
        <div className="pw-pending-actions">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Notă pentru utilizator (opțional)"
            aria-label={`Notă pentru ${request.userEmail}`}
          />
          <button
            type="button"
            className="danger-button"
            disabled={busy}
            onClick={() => onResolve("reject", note)}
          >
            Respinge
          </button>
          <button type="button" disabled={busy} onClick={() => onResolve("approve", note)}>
            Aprobă
          </button>
        </div>
      )}
    </article>
  );
}
