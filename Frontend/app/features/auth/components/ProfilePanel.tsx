import type { Actor } from "@/shared/api";
import { form } from "@/shared/lib/form";
import { changePassword } from "../api";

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
  return (
    <section className="panel">
      <h2>{user.email}</h2>
      <p>Rol · {user.role}</p>
      <h3>Schimbă parola</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const b = form(e);
          void onRun(() => changePassword(b), "Parolă actualizată.", exit);
        }}
      >
        <div className="grid">
          <label>
            Parola actuală
            <input
              name="current"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            Parola nouă
            <input
              name="password"
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              required
            />
          </label>
        </div>
        <button disabled={busy}>Salvează parola și deconectează-mă</button>
      </form>
    </section>
  );
}
