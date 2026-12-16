"use client";
import { useEffect, useState } from "react";
import { invalidateApiCache, rights, type Actor } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { actionLabels, formatDetails } from "@/shared/ui/AuditLogPanel";
import {
  cancelPasswordRequest,
  completePasswordRequest,
  createPasswordRequest,
  listMyPasswordRequests,
  passwordRequestStatusClass,
  passwordRequestStatusLabels,
  type PasswordRequest,
} from "@/features/password-requests/api";
import {
  getAccount,
  revokeOtherSessions,
  type AccountInfo,
  type AccountSession,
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

/** Rezumă user-agent-ul într-o etichetă scurtă: „Chrome pe Windows”. */
function deviceLabel(agent: string | null) {
  if (!agent) return "Dispozitiv necunoscut";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Chrome\//.test(agent)
          ? "Chrome"
          : /Safari\//.test(agent)
            ? "Safari"
            : "Browser";
  const os = /iPhone|iPad/.test(agent)
    ? "iOS"
    : /Android/.test(agent)
      ? "Android"
      : /Windows/.test(agent)
        ? "Windows"
        : /Mac OS X/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  return os ? `${browser} pe ${os}` : browser;
}

function initialsOf(email: string) {
  return (
    email
      .split("@")[0]
      .split(/[._-]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("") || "U"
  );
}

export function ProfilePanel({
  user,
  busy,
  exit,
  onRun,
}: {
  user: Actor;
  busy: boolean;
  exit: () => void;
  onRun: (
    action: () => Promise<unknown>,
    message: string,
    after?: () => void,
  ) => void;
}) {
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAccount()
      .then((data) => !cancelled && setAccount(data))
      .catch((e) => !cancelled && setLoadError(err(e)));
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const profile = account?.user ?? user;
  const sessions = account?.sessions ?? [];
  const otherSessions = sessions.filter((s) => !s.current).length;

  return (
    <div className="account-page">
      <section className="panel account-hero">
        <span className="account-avatar" aria-hidden="true">
          {initialsOf(profile.email)}
        </span>
        <div className="account-hero-text">
          <h2>{profile.email}</h2>
          <p>
            {account?.roleLabel ?? profile.role}
            <span className="account-sep">·</span>
            Cont #{profile.id}
          </p>
        </div>
        <span
          className={`user-state ${profile.active === false ? "is-disabled" : "is-active"}`}
        >
          {profile.active === false ? "Dezactivat" : "Activ"}
        </span>
      </section>

      {loadError && <p className="notice">{loadError}</p>}

      <div className="account-grid">
        <section className="panel">
          <h2>Detalii cont</h2>
          <dl className="account-facts">
            <div>
              <dt>E-mail</dt>
              <dd>{profile.email}</dd>
            </div>
            <div>
              <dt>Rol</dt>
              <dd>{account?.roleLabel ?? profile.role}</dd>
            </div>
            <div>
              <dt>Parolă schimbată</dt>
              <dd>
                {account
                  ? account.lastPasswordChange
                    ? dateTime(account.lastPasswordChange)
                    : "Niciodată"
                  : "…"}
              </dd>
            </div>
            <div>
              <dt>Sesiuni active</dt>
              <dd>{account ? sessions.length : "…"}</dd>
            </div>
          </dl>
        </section>

        <section className="panel">
          <div className="panel-title">
            <h2>Permisiuni</h2>
            <small>{profile.permissions.length} active</small>
          </div>
          {profile.permissions.length ? (
            <ul className="spec-chips">
              {profile.permissions.map((p) => (
                <li key={p}>{rights[p] ?? p}</li>
              ))}
            </ul>
          ) : (
            <p className="muted-note">Contul nu are permisiuni atribuite.</p>
          )}
        </section>
      </div>

      <PasswordRequestSection busy={busy} exit={exit} onRun={onRun} />

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Sesiuni active</h2>
            <p className="muted-note">
              Dispozitivele pe care ești conectat. O sesiune expiră după 24 de ore.
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            disabled={busy || otherSessions === 0}
            onClick={() =>
              onRun(
                revokeOtherSessions,
                "Ai fost deconectat de pe celelalte dispozitive.",
                () => setReload((n) => n + 1),
              )
            }
          >
            Deconectează celelalte
          </button>
        </div>
        {!account && !loadError && <p className="muted-note">Se încarcă…</p>}
        {sessions.map((session, index) => (
          <SessionRow key={index} session={session} />
        ))}
      </section>

      <section className="panel">
        <h2>Activitate recentă</h2>
        {account && account.activity.length === 0 && (
          <p className="muted-note">Nicio activitate înregistrată.</p>
        )}
        {account?.activity.map((entry) => {
          // Cine a făcut acțiunea vine direct din jurnal: fără cereri suplimentare sau permisiuni.
          const by =
            entry.actorId === profile.id
              ? "Tu"
              : entry.actorEmail ?? "Sistem";
          const details = formatDetails(entry);
          return (
          <article key={entry.id} className="account-activity">
            <div>
              <h3>{actionLabels[entry.action] ?? entry.action}</h3>
              <small>
                <span className={entry.actorId === profile.id ? "" : "account-actor"}>{by}</span>
                {details !== "—" && <> · {details}</>}
              </small>
            </div>
            <time>{dateTime(entry.createdAt)}</time>
          </article>
          );
        })}
      </section>
    </div>
  );
}

function SessionRow({ session }: { session: AccountSession }) {
  return (
    <article className="account-session">
      <div>
        <h3>
          {deviceLabel(session.userAgent)}
          {session.current && <span className="account-current">Sesiunea curentă</span>}
        </h3>
        <small>Conectat {dateTime(session.createdAt)}</small>
      </div>
      <small>Expiră {dateTime(session.expiresAt)}</small>
    </article>
  );
}

type RunFn = (
  action: () => Promise<unknown>,
  message: string,
  after?: () => void,
) => void;

/**
 * Parola nu se poate schimba direct: utilizatorul trimite o cerere cu motiv,
 * iar după aprobarea unui administrator o poate seta aici, în fereastra de 24h.
 */
function PasswordRequestSection({
  busy,
  exit,
  onRun,
}: {
  busy: boolean;
  exit: () => void;
  onRun: RunFn;
}) {
  const [requests, setRequests] = useState<PasswordRequest[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [reason, setReason] = useState("");

  useEffect(() => {
    let cancelled = false;
    invalidateApiCache("/users/my-password-requests");
    listMyPasswordRequests()
      .then((rows) => !cancelled && setRequests(rows))
      .catch((e) => !cancelled && setLoadError(err(e)));
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const again = () => setReload((n) => n + 1);
  const latest = requests?.[0];
  const open =
    latest && (latest.status === "pending" || latest.status === "approved")
      ? latest
      : undefined;

  return (
    <section className="panel">
      <h2>Parolă</h2>
      <p className="muted-note account-lead">
        Parola se schimbă doar cu aprobarea unui administrator. Trimite o cerere
        cu motivul, iar după aprobare o vei putea seta de aici.
      </p>

      {loadError && <p className="warn">{loadError}</p>}
      {!requests && !loadError && <p className="muted-note">Se încarcă…</p>}

      {latest && !open && latest.status !== "completed" && (
        <div className="pw-request-last">
          <span className={`status ${passwordRequestStatusClass[latest.status]}`}>
            {passwordRequestStatusLabels[latest.status]}
          </span>
          <span>
            Ultima cerere, din {dateTime(latest.createdAt)}
            {latest.resolverNote ? ` — „${latest.resolverNote}”` : ""}
          </span>
        </div>
      )}

      {open?.status === "pending" && (
        <div className="pw-request-card">
          <div className="pw-request-head">
            <span className={`status ${passwordRequestStatusClass.pending}`}>
              {passwordRequestStatusLabels.pending}
            </span>
            <small>Trimisă {dateTime(open.createdAt)}</small>
          </div>
          <p className="pw-request-reason">„{open.reason}”</p>
          <p className="muted-note">
            Un administrator va analiza cererea. Vei vedea răspunsul aici.
          </p>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() =>
                onRun(() => cancelPasswordRequest(open.id), "Cerere anulată.", again)
              }
            >
              Anulează cererea
            </button>
          </div>
        </div>
      )}

      {open?.status === "approved" && (
        <ApprovedPasswordForm
          request={open}
          busy={busy}
          exit={exit}
          onRun={onRun}
          onCancel={() =>
            onRun(() => cancelPasswordRequest(open.id), "Cerere anulată.", again)
          }
        />
      )}

      {requests && !open && (
        <form
          className="pw-request-form"
          onSubmit={(e) => {
            e.preventDefault();
            const text = reason.trim();
            if (text.length < 5) return;
            onRun(
              () => createPasswordRequest(text),
              "Cererea a fost trimisă administratorului.",
              () => {
                setReason("");
                again();
              },
            );
          }}
        >
          <label>
            Motivul cererii
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="De ex.: bănuiesc că parola a fost văzută de altcineva."
              required
            />
            <small className="muted-note">{reason.trim().length}/500</small>
          </label>
          <div className="actions">
            <button disabled={busy || reason.trim().length < 5}>
              Trimite cererea
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function ApprovedPasswordForm({
  request,
  busy,
  exit,
  onRun,
  onCancel,
}: {
  request: PasswordRequest;
  busy: boolean;
  exit: () => void;
  onRun: RunFn;
  onCancel: () => void;
}) {
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const mismatch = confirm.length > 0 && next !== confirm;
  const tooShort = next.length > 0 && next.length < 8;
  const valid = next.length >= 8 && next === confirm;
  const type = show ? "text" : "password";

  return (
    <div className="pw-request-card is-approved">
      <div className="pw-request-head">
        <span className={`status ${passwordRequestStatusClass.approved}`}>
          {passwordRequestStatusLabels.approved}
        </span>
        <small>
          de {request.resolvedByEmail ?? "administrator"} · valabilă până la{" "}
          {dateTime(request.approvedUntil)}
        </small>
      </div>
      {request.resolverNote && (
        <p className="pw-request-reason">„{request.resolverNote}”</p>
      )}
      <form
        className="account-password"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onRun(
            () => completePasswordRequest(request.id, next),
            "Parolă actualizată. Autentifică-te cu parola nouă.",
            exit,
          );
        }}
      >
        <label>
          Parola nouă
          <input
            type={type}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
          />
          {tooShort && <small className="warn">Minimum 8 caractere.</small>}
        </label>
        <label>
          Confirmă parola nouă
          <input
            type={type}
            autoComplete="new-password"
            maxLength={128}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
          {mismatch && <small className="warn">Parolele nu coincid.</small>}
        </label>
        <div className="account-password-actions">
          <label className="check">
            <input
              type="checkbox"
              checked={show}
              onChange={(e) => setShow(e.target.checked)}
            />
            Arată parolele
          </label>
          <div className="actions">
            <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
              Renunță
            </button>
            <button disabled={busy || !valid}>Setează parola</button>
          </div>
        </div>
      </form>
      <p className="muted-note">
        După setare vei fi deconectat de pe toate dispozitivele.
      </p>
    </div>
  );
}
