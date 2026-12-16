"use client";
import { useState } from "react";
import {
  roleRights,
  type AccessRole,
  type Actor,
} from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { AuditLogPanel } from "@/shared/ui/AuditLogPanel";
import { createResetLink } from "../api";
import { PermissionPicker } from "./PermissionPicker";

const roleLabel = (roles: AccessRole[], code: string) =>
  roles.find((role) => role.code === code)?.label ||
  (
    {
      master: "Master",
      administrator: "Administrator",
      agent: "Agent",
      client: "Client",
      custom: "Personalizat",
    } as Record<string, string>
  )[code] ||
  code;
const rolePermissions = (roles: AccessRole[], code: string) =>
  roles.find((role) => role.code === code)?.permissions ||
  roleRights[code] ||
  [];

export function Accounts({
  users,
  roles,
  canManageRoles,
  create,
  save,
  toggle,
  remove,
  createRole,
  saveRole,
}: {
  users: Actor[];
  roles: AccessRole[];
  canManageRoles: boolean;
  create: (b: unknown) => void;
  save: (id: number, b: unknown) => void;
  toggle: (user: Actor) => void;
  remove: (user: Actor) => void;
  createRole: (b: { label: string; permissions: string[] }) => void;
  saveRole: (id: number, b: { label: string; permissions: string[] }) => void;
}) {
  const [editor, setEditor] = useState<Actor | "new" | null>(null);
  const [resetLink, setResetLink] = useState<{ email: string; url: string } | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");
  async function generateResetLink(user: Actor) {
    if (resetBusy) return;
    setResetBusy(true);
    setResetError("");
    try {
      const { token } = await createResetLink(user.id);
      const url = new URL(window.location.href);
      url.search = `?reset=${token}`;
      setResetLink({ email: user.email, url: url.toString() });
    } catch (e) {
      setResetError(err(e));
    } finally {
      setResetBusy(false);
    }
  }
  const [editorRole, setEditorRole] = useState("agent");
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [roleEditor, setRoleEditor] = useState<AccessRole | "new" | null>(null);
  const [rolePermissionsSelected, setRolePermissionsSelected] = useState<
    string[]
  >([]);
  const assignableRoles = roles.filter((role) => role.code !== "master");
  const inherited = rolePermissions(roles, editorRole);
  const open = (value: Actor | "new") => {
    setEditor(value);
    setEditorRole(
      value === "new" || value.role === "client"
        ? assignableRoles.find((role) => role.code === "agent")?.code ||
            assignableRoles[0]?.code ||
            "agent"
        : value.role,
    );
    setSelectedExtras(value === "new" ? [] : value.extras || []);
  };
  const openRole = (value: AccessRole | "new") => {
    setRoleEditor(value);
    setRolePermissionsSelected(value === "new" ? [] : value.permissions);
  };
  return (
    <>
      <section className="panel users-panel">
        <div className="client-tools">
          <div>
            <h2>Utilizatorii platformei</h2>
            <p>Administrează accesul, rolurile și starea conturilor.</p>
          </div>
          <button onClick={() => open("new")}>+ Adaugă utilizator</button>
        </div>
        <div className="users-head">
          <span>Utilizator</span>
          <span>Rol</span>
          <span>Status</span>
          <span>Acțiuni</span>
        </div>
        {users.map((user) => (
          <article className="user-row" key={user.id}>
            <div className="user-identity">
              <i>{user.email.slice(0, 1).toUpperCase()}</i>
              <div>
                <strong>{user.email}</strong>
                <small>Cont #{user.id}</small>
              </div>
            </div>
            <span className="user-role">{roleLabel(roles, user.role)}</span>
            <span
              className={`user-state ${user.active === false ? "is-disabled" : "is-active"}`}
            >
              {user.active === false ? "Dezactivat" : "Activ"}
            </span>
            <div className="user-actions">
              {user.role === "master" ? (
                <small>Cont protejat</small>
              ) : (
                <>
                  <button className="secondary" onClick={() => open(user)}>
                    Modifică
                  </button>
                  <button
                    className="secondary"
                    disabled={resetBusy}
                    onClick={() => void generateResetLink(user)}
                  >
                    Link resetare
                  </button>
                  <button className="secondary" onClick={() => toggle(user)}>
                    {user.active === false ? "Activează" : "Dezactivează"}
                  </button>
                  <button
                    className="danger-button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Ștergi definitiv utilizatorul ${user.email}?`,
                        )
                      )
                        remove(user);
                    }}
                  >
                    Șterge
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
        {!users.length && <p>Nu există utilizatori înregistrați.</p>}
        {resetError && <p role="alert">{resetError}</p>}
        {resetLink && (
          <div className="modal-backdrop" role="presentation">
            <section className="client-modal user-modal">
              <div className="modal-title">
                <div>
                  <small>Resetare parolă</small>
                  <h2>Link pentru {resetLink.email}</h2>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Închide"
                  onClick={() => setResetLink(null)}
                >
                  ×
                </button>
              </div>
              <p>
                Trimite manual acest link utilizatorului (WhatsApp, e-mail
                etc.). Este valabil o singură dată, timp de o oră.
              </p>
              <label>
                Link de resetare
                <input
                  readOnly
                  value={resetLink.url}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setResetLink(null)}
                >
                  Închide
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void navigator.clipboard
                      ?.writeText(resetLink.url)
                      .catch(() => {})
                  }
                >
                  Copiază linkul
                </button>
              </div>
            </section>
          </div>
        )}
        {editor && (
          <div className="modal-backdrop" role="presentation">
            <form
              className="client-modal user-modal"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const payload = {
                  email: data.get("email"),
                  password: data.get("password"),
                  role: data.get("role"),
                  extras: data.getAll("extras"),
                  active: data.get("active") === "on",
                };
                if (editor === "new") create(payload);
                else save(editor.id, payload);
                setEditor(null);
              }}
            >
              <div className="modal-title">
                <div>
                  <small>Administrare acces</small>
                  <h2>
                    {editor === "new"
                      ? "Utilizator nou"
                      : "Modifică utilizatorul"}
                  </h2>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Închide"
                  onClick={() => setEditor(null)}
                >
                  ×
                </button>
              </div>
              <div className="grid user-main-fields">
                <label>
                  Adresă de e-mail
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    defaultValue={editor === "new" ? "" : editor.email}
                  />
                </label>
                <label>
                  {editor === "new" ? "Parolă" : "Parolă nouă (opțional)"}
                  <input
                    name="password"
                    type="password"
                    required={editor === "new"}
                    minLength={8}
                    maxLength={128}
                  />
                </label>
                <label>
                  Rol
                  <select
                    name="role"
                    value={editorRole}
                    onChange={(event) => {
                      const role = event.target.value;
                      setEditorRole(role);
                      setSelectedExtras((current) =>
                        current.filter(
                          (permission) =>
                            !rolePermissions(roles, role).includes(permission),
                        ),
                      );
                    }}
                  >
                    {assignableRoles.map((role) => (
                      <option value={role.code} key={role.code}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="account-active">
                  <span>
                    <strong>Cont activ</strong>
                    <small>
                      Utilizatorul se poate autentifica în aplicație.
                    </small>
                  </span>
                  <input
                    className="toggle-input"
                    name="active"
                    type="checkbox"
                    defaultChecked={
                      editor === "new" || editor.active !== false
                    }
                  />
                  <i className="toggle-visual" aria-hidden="true" />
                </label>
              </div>
              <PermissionPicker
                name="extras"
                selected={selectedExtras}
                onChange={setSelectedExtras}
                inherited={inherited}
                hint="Permisiunile incluse în rol sunt preselectate. Poți acorda și acces suplimentar pe fiecare modul."
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setEditor(null)}
                >
                  Renunță
                </button>
                <button>
                  {editor === "new"
                    ? "Creează utilizatorul"
                    : "Salvează modificările"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
      <section className="panel users-panel roles-panel">
        <div className="client-tools">
          <div>
            <h2>Roluri</h2>
            <p>
              Definește pachete de permisiuni pe care le atribui utilizatorilor.
            </p>
          </div>
          {canManageRoles && (
            <button onClick={() => openRole("new")}>+ Adaugă rol</button>
          )}
        </div>
        <div className="users-head roles-head">
          <span>Rol</span>
          <span>Tip</span>
          <span>Permisiuni</span>
          <span>Acțiuni</span>
        </div>
        {roles.map((role) => (
          <article className="user-row role-row" key={role.id}>
            <div className="user-identity">
              <i>{role.label.slice(0, 1).toUpperCase()}</i>
              <div>
                <strong>{role.label}</strong>
                <small>{role.code}</small>
              </div>
            </div>
            <span
              className={`user-state ${role.systemRole ? "is-system" : "is-active"}`}
            >
              {role.systemRole ? "Sistem" : "Personalizat"}
            </span>
            <span className="role-permission-count">
              {role.permissions.length}{" "}
              {role.permissions.length === 1 ? "permisiune" : "permisiuni"}
            </span>
            <div className="user-actions">
              {!canManageRoles || role.editable === false ? (
                <small>
                  {role.editable === false ? "Toate permisiunile" : "Doar vizualizare"}
                </small>
              ) : (
                <button
                  className="secondary"
                  onClick={() => openRole(role)}
                >
                  Modifică
                </button>
              )}
            </div>
          </article>
        ))}
        {!roles.length && <p>Nu există roluri definite.</p>}
        {roleEditor && (
          <div className="modal-backdrop" role="presentation">
            <form
              className="client-modal user-modal"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const payload = {
                  label: String(data.get("label") || ""),
                  permissions: rolePermissionsSelected,
                };
                if (roleEditor === "new") createRole(payload);
                else saveRole(roleEditor.id, payload);
                setRoleEditor(null);
              }}
            >
              <div className="modal-title">
                <div>
                  <small>Administrare roluri</small>
                  <h2>
                    {roleEditor === "new" ? "Rol nou" : "Modifică rolul"}
                  </h2>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Închide"
                  onClick={() => setRoleEditor(null)}
                >
                  ×
                </button>
              </div>
              <div className="grid user-main-fields">
                <label>
                  Denumire rol
                  <input
                    name="label"
                    required
                    maxLength={80}
                    defaultValue={
                      roleEditor === "new" ? "" : roleEditor.label
                    }
                  />
                </label>
              </div>
              {roleEditor !== "new" && roleEditor.systemRole && (
                <p className="muted-note role-system-note">
                  Rol de sistem: codul <code>{roleEditor.code}</code> rămâne neschimbat.
                  Modificările se aplică imediat tuturor utilizatorilor cu acest rol.
                </p>
              )}
              <PermissionPicker
                selected={rolePermissionsSelected}
                onChange={setRolePermissionsSelected}
                hint="Bifează drepturile pe care le include acest rol."
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setRoleEditor(null)}
                >
                  Renunță
                </button>
                <button>
                  {roleEditor === "new"
                    ? "Creează rolul"
                    : "Salvează modificările"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
      <AuditLogPanel />
    </>
  );
}
