"use client";
import { useEffect, useState } from "react";
import { peekCached, type Client, type Page } from "@/shared/api";
import { err } from "@/shared/lib/errors";
import { clientsListPath, listClients } from "../api";
import { kindNames } from "../types";
import { ClientFile } from "./ClientFile";
import { ProfileForm } from "./ProfileForm";

const emptyPage: Page<Client> = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  pages: 1,
};

export function Clients({
  refresh,
  canWrite,
  active = true,
  reload = 0,
}: {
  refresh: () => void;
  canWrite: boolean;
  active?: boolean;
  reload?: number;
}) {
  const [selected, setSelected] = useState<number | "new" | null>(null),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  const cachedFirst = peekCached<Page<Client>>(clientsListPath("", 1));
  const [result, setResult] = useState<Page<Client>>(cachedFirst ?? emptyPage),
    [loading, setLoading] = useState(!cachedFirst),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const path = clientsListPath(query, page);
    const cached = peekCached<Page<Client>>(path);
    if (cached) {
      setResult(cached);
      setLoading(false);
      setError("");
    } else {
      setLoading(true);
      setError("");
    }
    const delay = query.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      listClients(query, page)
        .then((data) => {
          if (alive) setResult(data);
        })
        .catch((e) => {
          if (alive) setError(err(e));
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, delay);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, page, reload]);
  if (!active) return null;
  if (selected === "new")
    return (
      <ProfileForm
        cancel={() => setSelected(null)}
        done={(id) => {
          refresh();
          setSelected(id);
        }}
      />
    );
  if (selected !== null)
    return (
      <ClientFile
        key={selected}
        id={selected}
        back={() => setSelected(null)}
        refresh={refresh}
        canWrite={canWrite}
      />
    );
  return (
    <section className="panel">
      <div className="client-tools">
        <label>
          Caută un client
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Nume, CNP/CUI, e-mail sau telefon"
          />
        </label>
        {canWrite && (
          <button onClick={() => setSelected("new")}>Adaugă client</button>
        )}
      </div>
      {loading && !result.items.length && (
        <p role="status">Se caută în registrul de clienți…</p>
      )}
      {error && <p role="alert">{error}</p>}
      {result.items.map((c) => (
        <article key={c.id}>
          <div>
            <small>{c.kind ? kindNames[c.kind] : "Tip necompletat"}</small>
            <h3>{c.name}</h3>
            <p>{[c.email, c.phone].filter(Boolean).join(" · ")}</p>
          </div>
          <button className="secondary" onClick={() => setSelected(c.id)}>
            Deschide fișa
          </button>
        </article>
      ))}
      {!loading && !result.items.length && (
        <p>{query ? "Niciun rezultat." : "Registrul de clienți este gol."}</p>
      )}
      <div className="pager">
        <button
          className="secondary"
          disabled={page <= 1 || loading}
          onClick={() => setPage((n) => n - 1)}
        >
          Înapoi
        </button>
        <span>
          Pagina {result.page} din {result.pages} · {result.total} clienți
        </span>
        <button
          className="secondary"
          disabled={page >= result.pages || loading}
          onClick={() => setPage((n) => n + 1)}
        >
          Înainte
        </button>
      </div>
    </section>
  );
}
