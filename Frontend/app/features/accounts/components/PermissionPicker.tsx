import { rights } from "@/shared/api";

const permissionGroups = [
  { label: "Dashboard", prefixes: ["dashboard."] },
  { label: "Rezervări", prefixes: ["bookings."] },
  { label: "Flotă", prefixes: ["fleet."] },
  { label: "Întreținere & daune", prefixes: ["maintenance."] },
  { label: "Documente", prefixes: ["documents."] },
  { label: "Clienți", prefixes: ["clients."] },
  { label: "Companie", prefixes: ["company."] },
  { label: "Administrare", prefixes: ["accounts.", "users.", "roles.", "passwords."] },
];

export function PermissionPicker({
  selected,
  onChange,
  inherited = [],
  name = "permissions",
  hint,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
  inherited?: string[];
  name?: string;
  hint: string;
}) {
  return (
    <fieldset className="permissions-box">
      <legend>Permisiuni</legend>
      <p>{hint}</p>
      <div className="permission-groups">
        {permissionGroups.map((group) => (
          <section className="permission-group" key={group.label}>
            <h3>{group.label}</h3>
            <div>
              {Object.entries(rights)
                .filter(([key]) =>
                  group.prefixes.some((prefix) => key.startsWith(prefix)),
                )
                .map(([key, label]) => {
                  const isInherited = inherited.includes(key);
                  return (
                    <label
                      className={`check${isInherited ? " is-inherited" : ""}`}
                      key={key}
                    >
                      <input
                        type="checkbox"
                        name={name}
                        value={key}
                        disabled={isInherited}
                        checked={isInherited || selected.includes(key)}
                        onChange={(event) =>
                          onChange(
                            event.target.checked
                              ? [...selected, key]
                              : selected.filter(
                                  (permission) => permission !== key,
                                ),
                          )
                        }
                      />
                      {label}
                      {isInherited && <small>Inclus în rol</small>}
                    </label>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </fieldset>
  );
}
