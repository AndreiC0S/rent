"use client";
import { useState } from "react";
import { err } from "@/shared/lib/errors";
import { form, type Submit } from "@/shared/lib/form";
import { Brand } from "@/shared/ui/Brand";
import { resetPassword } from "../api";

export function ResetPasswordForm({
  token,
  onDone,
}: {
  token: string;
  onDone: () => void;
}) {
  const [msg, setMsg] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(e: Submit) {
    e.preventDefault();
    const b = form(e) as { password: string; confirm: string };
    if (b.password !== b.confirm) {
      setMsg("Parolele nu coincid.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await resetPassword({ token, password: b.password });
      setDone(true);
    } catch (e) {
      setMsg(err(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <aside className="auth-hero">
        <Brand />
        <div className="auth-hero-copy">
          <h2>Setează o parolă nouă.</h2>
          <p>Linkul de resetare e valabil o singură dată, timp de o oră.</p>
        </div>
        <small>© {new Date().getFullYear()} Rent Desk</small>
      </aside>
      <section className="loginCard">
        {done ? (
          <>
            <h1>Parolă setată</h1>
            <p className="auth-lead">
              Te poți autentifica acum cu noua parolă.
            </p>
            <button onClick={onDone}>Mergi la autentificare</button>
          </>
        ) : (
          <>
            <h1>Parolă nouă</h1>
            <p className="auth-lead">Alege o parolă nouă pentru contul tău.</p>
            <form onSubmit={submit}>
              <label>
                Parolă nouă
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
              <label>
                Confirmă parola
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
              {msg && <p role="alert">{msg}</p>}
              <button disabled={busy}>Salvează parola nouă</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
