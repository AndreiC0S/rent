"use client";
import { useEffect, useState } from "react";
import type { Actor } from "@/shared/api";
import { Brand } from "@/shared/ui/Brand";
import { AuthForm } from "@/features/auth/components/AuthForm";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import { getMe } from "@/features/auth/api";
import { Desk } from "@/features/shell/components/Desk";

export default function Page() {
  const [user, setUser] = useState<Actor | null>(null);
  const [checkingSession,setCheckingSession]=useState(true);
  const [resetToken, setResetToken] = useState<string | null>(null);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("reset");
    if (token) setResetToken(token);
  }, []);
  useEffect(() => {
    let live = true;
    getMe()
      .then((u) => {
        if (live) setUser(u);
      })
      .catch(() => {})
      .finally(()=>{if(live)setCheckingSession(false)});
    const logout = () => {setUser(null);setCheckingSession(false)};
    window.addEventListener("rent:signed-out", logout);
    return () => {
      live = false;
      window.removeEventListener("rent:signed-out", logout);
    };
  }, []);
  if (resetToken)
    return (
      <ResetPasswordForm
        token={resetToken}
        onDone={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete("reset");
          window.history.replaceState(null, "", `${url.pathname}${url.search}`);
          setResetToken(null);
        }}
      />
    );
  if(checkingSession)return <main className="session-loading" aria-live="polite"><Brand/><span>Se verifică sesiunea…</span></main>;
  return user ? (
    <Desk user={user} exit={() => {setUser(null);setCheckingSession(false)}} />
  ) : (
    <AuthForm onLogin={u=>{setUser(u);setCheckingSession(false)}} />
  );
}
