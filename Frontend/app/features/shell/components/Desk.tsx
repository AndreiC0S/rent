"use client";
import { useEffect, useState } from "react";
import {
  day,
  docs,
  type AccessRole,
  type Actor,
  type Booking,
  type Car,
  type Client,
  type Page,
} from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { Brand } from "@/shared/ui/Brand";
import { Dashboard } from "@/features/dashboard/components/Dashboard";
import { Clients } from "@/features/clients/components/Clients";
import { BookingsPanel } from "@/features/bookings/components/BookingsPanel";
import { FleetHub } from "@/features/fleet/components/FleetHub";
import { ContractsPanel } from "@/features/documents/components/ContractsPanel";
import { TemplatesPanel } from "@/features/documents/components/TemplatesPanel";
import { Accounts } from "@/features/accounts/components/Accounts";
import { CompanyPanel } from "@/features/company/components/CompanyPanel";
import { MaintenancePanel } from "@/features/maintenance/components/MaintenancePanel";
import { ProfilePanel } from "@/features/auth/components/ProfilePanel";
import { LogoutIcon, NavIcon } from "./NavIcon";
import {
  pageTitles,
  readTabFromUrl,
  tabLabels,
  writeTabToUrl,
  type Tab,
} from "../types";
import { emptyVehicleFilters, type VehicleFilterState } from "@/features/fleet/types";
import { listCars, fleetSummary as loadFleetSummary, saveCar } from "@/features/fleet/api";
import { listBookings } from "@/features/bookings/api";
import { listClients } from "@/features/clients/api";
import { logout } from "@/features/auth/api";
import {
  listUsers,
  listRoles,
  createUser,
  updateUser,
  deleteUser,
  createRole,
  updateRole,
} from "@/features/accounts/api";

function defaultTab(user: Actor): Tab {
  return user.permissions.includes("dashboard.view")
    ? "Dashboard"
    : user.permissions.includes("bookings.view")
      ? "Rezervări"
      : user.permissions.includes("fleet.view")
        ? "Flotă"
        : user.permissions.includes("documents.view")
          ? "Documente"
          : user.permissions.includes("clients.view")
            ? "Clienți"
            : user.permissions.includes("accounts.manage")
              ? "Conturi"
              : "Profil";
}

function tabAllowed(user: Actor, tab: Tab) {
  if (tab === "Profil") return true;
  if (tab === "Dashboard") return user.permissions.includes("dashboard.view");
  if (tab === "Rezervări") return user.permissions.includes("bookings.view");
  if (tab === "Flotă") return user.permissions.includes("fleet.view");
  if (tab === "Întreținere") return user.permissions.includes("maintenance.view");
  if (tab === "Documente" || tab === "Template-uri") return user.permissions.includes("documents.view");
  if (tab === "Clienți") return user.permissions.includes("clients.view");
  if (tab === "Conturi") return user.permissions.includes("accounts.manage");
  if (tab === "Companie") return user.permissions.includes("company.view");
  return false;
}

export function Desk({ user, exit }: { user: Actor; exit: () => void }) {
  const firstTab = defaultTab(user);
  const [tab, setTabState] = useState<Tab>(() => {
    const fromUrl = readTabFromUrl();
    return fromUrl && tabAllowed(user, fromUrl) ? fromUrl : firstTab;
  }),
    [carResult, setCarResult] = useState<Page<Car>>({items:[],total:0,page:1,pageSize:10,pages:1}),
    [fleetSummary,setFleetSummary]=useState({total:0,available:0,service:0,rented:0}),
    [carQuery,setCarQuery]=useState(""),[carPage,setCarPage]=useState(1),
    [fleetFilters,setFleetFilters]=useState<VehicleFilterState>({...emptyVehicleFilters}),
    [bookings, setBookings] = useState<Booking[]>([]),
    [clientResult,setClientResult] = useState<Page<Client>>({items:[],total:0,page:1,pageSize:10,pages:1}),
    [clientTotal,setClientTotal]=useState(0),
    [clientQuery,setClientQuery]=useState(""),[clientPage,setClientPage]=useState(1),
    [deskReady,setDeskReady] = useState(false),
    [loadError,setLoadError] = useState(false),
    [users, setUsers] = useState<Actor[]>([]),
    [roles, setRoles] = useState<AccessRole[]>([]),
    [editing, edit] = useState<Car | null | undefined>(),
    [notice, setNotice] = useState(""),
    [reload, refresh] = useState(0),
    [busy, setBusy] = useState(false);
  const can = (p: string) => user.permissions.includes(p);
  const cars=carResult.items;
  const setTab = (next: Tab) => {
    setTabState(next);
    writeTabToUrl(next);
  };
  useEffect(() => {
    writeTabToUrl(tab);
  }, []);
  useEffect(() => {
    let live = true;
    setLoadError(false);
    Promise.all([
      (can("fleet.view")||can("documents.view")||can("dashboard.view")||can("maintenance.view")) ? listCars(carQuery,fleetFilters,carPage) : Promise.resolve({items:[],total:0,page:1,pageSize:10,pages:1}),
      can("bookings.view") ? listBookings() : Promise.resolve([]),
      user.permissions.includes("accounts.manage")
        ? listUsers()
        : Promise.resolve([]),
      user.permissions.includes("accounts.manage")
        ? listRoles()
        : Promise.resolve([]),
      can("clients.view") ? listClients(clientQuery,clientPage) : Promise.resolve({items:[],total:0,page:1,pageSize:10,pages:1}),
      can("dashboard.view") ? loadFleetSummary() : Promise.resolve({total:0,available:0,service:0,rented:0}),
    ])
      .then(([c, b, u, roleList, customerList,summary]) => {
        if (live) {
          setCarResult(c);
          setBookings(b);
          setUsers(u);
          setRoles(roleList);
          setClientResult(customerList);
          if(!clientQuery)setClientTotal(customerList.total);
          setFleetSummary(summary);
          setDeskReady(true);
        }
      })
      .catch((e) => {
        if (live) { setNotice(err(e)); setLoadError(true); }
      });
    return () => {
      live = false;
    };
  }, [user, reload, carQuery, carPage, fleetFilters, clientQuery, clientPage]);
  async function run(
    action: () => Promise<unknown>,
    message: string,
    after?: () => void,
  ) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await action();
      setNotice(message);
      after?.();
      refresh((n) => n + 1);
    } catch (e) {
      setNotice(err(e));
      refresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }
  const deadlines = cars
    .flatMap((c) =>
      Object.entries(c.docs)
        .filter((v): v is [string, string] => !!v[1])
        .map(([k, d]) => ({
          c,
          label: docs[k],
          d,
          days: Math.round((Date.parse(d) - Date.parse(day())) / 86400000),
        })),
    )
    .sort((a, b) => a.d.localeCompare(b.d));
  const navSections: { label: string; tabs: Tab[] }[] = [
    {
      label: "Operațiuni",
      tabs: [
        ...(can("dashboard.view") ? ["Dashboard" as const] : []),
        ...(can("bookings.view") ? ["Rezervări" as const] : []),
        ...(can("fleet.view") ? ["Flotă" as const] : []),
        ...(can("maintenance.view") ? ["Întreținere" as const] : []),
        ...(can("clients.view") ? ["Clienți" as const] : []),
      ],
    },
    {
      label: "Administrare",
      tabs: [
        ...(can("documents.view") ? ["Documente" as const, "Template-uri" as const] : []),
        ...(can("accounts.manage") ? ["Conturi" as const] : []),
        ...(can("company.view") ? ["Companie" as const] : []),
        "Profil",
      ],
    },
  ];
  const urgentDeadlines = deadlines.filter((d) => d.days <= 30).length;
  const initials = user.email.split("@")[0].split(/[._-]/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("") || "U";
  const roleLabel = roles.find((r) => r.code === user.role)?.label
    ?? ({ master: "Master", administrator: "Administrator", agent: "Agent", client: "Client" } as Record<string, string>)[user.role]
    ?? user.role;
  const hour = Number(new Intl.DateTimeFormat("ro-RO", { hour: "numeric", hour12: false, timeZone: "Europe/Bucharest" }).format(new Date()));
  const greeting = hour < 11 ? "Bună dimineața" : hour < 18 ? "Bună ziua" : "Bună seara";
  const heading = tab === "Dashboard"
    ? { title: `${greeting}!`, subtitle: "Iată ce se întâmplă astăzi în flota ta." }
    : pageTitles[tab];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Brand />
        </div>
        <nav aria-label="Navigare principală">
          {navSections.filter((section) => section.tabs.length).map((section) => (
            <div className="nav-section" key={section.label}>
              <span>{section.label}</span>
              {section.tabs.map((t) => (
                <button
                  key={t}
                  aria-current={t === tab ? "page" : undefined}
                  className={t === tab ? "sel" : ""}
                  onClick={() => {
                    setTab(t);
                    setNotice("");
                    edit(undefined);
                  }}
                >
                  <NavIcon tab={t} />
                  <span>{tabLabels[t]}</span>
                  {t === "Flotă" && urgentDeadlines > 0 ? (
                    <b title="Documente care expiră în 30 de zile">{urgentDeadlines}</b>
                  ) : null}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="session">
          <span className="avatar" aria-hidden="true">{initials}</span>
          <span className="session-info">
            <span className="user" title={user.email}>{user.email}</span>
            <small>{roleLabel}</small>
          </span>
          <button
            title="Ieșire din cont"
            aria-label="Ieșire din cont"
            onClick={() => run(() => logout(), "Deconectat", exit)}
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <main className="content">
          <div className="heading">
            <div>
              <h1>{heading.title}</h1>
              <p>{heading.subtitle}</p>
            </div>
            <div className="heading-actions">
              {tab === "Dashboard" && <span className="date-chip">{new Intl.DateTimeFormat("ro-RO", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Bucharest" }).format(new Date())}</span>}
              {(tab === "Dashboard" || tab === "Flotă" || tab === "Clienți") && can("bookings.create") && (
                <button onClick={() => setTab("Rezervări")}>
                  <span aria-hidden="true">+</span> Rezervare nouă
                </button>
              )}
            </div>
          </div>
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          {(tab === "Dashboard" || tab === "Clienți") && (!deskReady || loadError) &&
            (loadError ? <button className="secondary" onClick={()=>refresh(n=>n+1)}>Reîncarcă datele</button> : <p>Se încarcă datele…</p>)}
          {tab === "Dashboard" && deskReady && !loadError && <Dashboard fleet={fleetSummary} bookings={bookings} users={users} clientCount={clientTotal} showUsers={can("accounts.manage")} navigate={setTab}/>}
          {can("clients.view") && deskReady && !loadError && (
            <Clients
              active={tab === "Clienți"}
              canWrite={can("clients.write")}
              reload={reload}
              refresh={() => refresh((n) => n + 1)}
            />
          )}
          {/* Always mounted so booking form state and availability loading survive tab switches, as before. */}
          <BookingsPanel
            active={tab === "Rezervări"}
            can={can}
            bookings={bookings}
            users={users}
            clientResult={clientResult}
            clientQuery={clientQuery}
            busy={busy}
            reload={reload}
            run={run}
            refresh={()=>refresh(n=>n+1)}
            setNotice={setNotice}
            setClientResult={setClientResult}
            setClientTotal={setClientTotal}
            setClientQuery={setClientQuery}
            setClientPage={setClientPage}
          />
          {tab === "Flotă" && (
            <FleetHub
              canFleetWrite={can("fleet.write")}
              cars={cars}
              carResult={carResult}
              carQuery={carQuery}
              carPage={carPage}
              fleetFilters={fleetFilters}
              deadlines={deadlines}
              editing={editing}
              onQuery={(value) => {
                setCarQuery(value);
                setCarPage(1);
              }}
              onPage={setCarPage}
              onFilters={(value) => {
                setFleetFilters(value);
                setCarPage(1);
              }}
              onEdit={edit}
              onCloseEditor={() => edit(undefined)}
              onSaveVehicle={(b) =>
                run(
                  () => saveCar(editing ? editing.id : null, b),
                  "Vehicul salvat.",
                  () => edit(undefined),
                )
              }
            />
          )}
          {tab === "Întreținere" && (
            <MaintenancePanel cars={cars} canWrite={can("maintenance.write")} />
          )}
          {tab === "Documente" && (
            <ContractsPanel canWrite={can("documents.write")} />
          )}
          {tab === "Template-uri" && (
            <TemplatesPanel
              canWrite={can("documents.write")}
              onNavigateToCompany={
                can("company.view") ? () => setTab("Companie") : undefined
              }
            />
          )}
          {tab === "Conturi" && (
            <Accounts
              users={users}
              roles={roles}
              canManageRoles={can("roles.manage")}
              create={b=>void run(()=>createUser(b),"Utilizator creat.")}
              save={(id, b) =>
                void run(
                  () => updateUser(id, b),
                  "Utilizator actualizat.",
                )
              }
              toggle={target=>void run(()=>updateUser(target.id,{email:target.email,role:target.role,extras:target.extras||[],active:target.active===false}),target.active===false?"Utilizator activat.":"Utilizator dezactivat.")}
              remove={target=>void run(()=>deleteUser(target.id),"Utilizator șters.")}
              createRole={b=>void run(()=>createRole(b),"Rol creat.")}
              saveRole={(id,b)=>void run(()=>updateRole(id,b),"Rol actualizat.")}
            />
          )}
          {tab === "Companie" && (
            <CompanyPanel
              canWrite={can("company.write")}
              canLookup={can("clients.write")}
            />
          )}
          {tab === "Profil" && (
            <ProfilePanel user={user} busy={busy} exit={exit} onRun={run} />
          )}
        </main>
      </div>
    </div>
  );
}
