"use client";
import { useState } from "react";
import type { Actor } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { form, type Submit } from "@/shared/lib/form";
import { Brand } from "@/shared/ui/Brand";
import { login, register } from "../api";

export function AuthForm({ onLogin }: { onLogin: (u: Actor) => void }) {
  const [registerMode, setRegisterMode] = useState(false),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: Submit) {
    e.preventDefault();
    const b = form(e);
    setBusy(true);
    setMsg("");
    try {
      if (registerMode) await register(b);
      onLogin((await login(b)).user);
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
          <h2>Toată flota ta, într-un singur loc.</h2>
          <p>Rezervări, predări și returnări, clienți și contracte generate automat, fără hârtii pierdute.</p>
          <ul>
            <li>Disponibilitate în timp real pentru fiecare mașină</li>
            <li>Contracte completate automat din rezervare</li>
            <li>Alerte pentru RCA, ITP, CASCO și rovinietă</li>
          </ul>
        </div>
        <small>© {new Date().getFullYear()} Rent Desk</small>
      </aside>
      <section className="loginCard">
        <h1>{registerMode ? "Creează un cont" : "Bine ai revenit"}</h1>
        <p className="auth-lead">
          {registerMode ? "Completează datele pentru a începe." : "Autentifică-te pentru a continua în panoul de administrare."}
        </p>
        <form onSubmit={submit}>
          <label>
            Adresă de e-mail
            <input
              autoComplete="email"
              name="email"
              type="email"
              placeholder="nume@exemplu.ro"
              required
            />
          </label>
          <label>
            Parolă
            <input
              key={String(registerMode)}
              name="password"
              autoComplete={registerMode ? "new-password" : "current-password"}
              type="password"
              minLength={registerMode ? 8 : 1}
              maxLength={128}
              required
            />
          </label>
          {msg && <p role="alert">{msg}</p>}
          <button disabled={busy}>
            {registerMode ? "Creează cont" : "Intră în cont"}
          </button>
        </form>
        <button
          className="textBtn"
          onClick={() => {
            setRegisterMode(!registerMode);
            setMsg("");
          }}
        >
          {registerMode
            ? "Ai deja cont? Autentifică-te"
            : "Nu ai cont? Înregistrează-te"}
        </button>
      </section>
    </main>
  );
}
