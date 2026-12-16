export type Tab =
  | "Dashboard"
  | "Clienți"
  | "Rezervări"
  | "Flotă"
  | "Întreținere"
  | "Documente"
  | "Template-uri"
  | "Conturi"
  | "Cereri parolă"
  | "Companie"
  | "Profil";

export const tabSlugs: Record<Tab, string> = {
  Dashboard: "dashboard",
  Rezervări: "rezervari",
  Flotă: "flota",
  Întreținere: "intretinere",
  Documente: "contracte",
  "Template-uri": "templateuri",
  Clienți: "clienti",
  Conturi: "utilizatori",
  "Cereri parolă": "cereri-parola",
  Companie: "firma",
  Profil: "cont",
};

export function tabFromSlug(slug: string | null | undefined, view?: string | null): Tab | null {
  if (!slug) return null;
  if (slug === "setari") return "Profil";
  if (slug === "documente") return view === "contracte" ? "Documente" : "Template-uri";
  const match = (Object.entries(tabSlugs) as [Tab, string][]).find(
    ([, value]) => value === slug,
  );
  return match?.[0] ?? null;
}

export function writeTabToUrl(tab: Tab) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", tabSlugs[tab]);
  if (tab !== "Flotă") url.searchParams.delete("view");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function readTabFromUrl(): Tab | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return tabFromSlug(params.get("tab"), params.get("view"));
}

export const tabLabels: Record<Tab, string> = {
  Dashboard: "Prezentare generală",
  Rezervări: "Rezervări",
  Flotă: "Flotă auto",
  Întreținere: "Întreținere",
  Documente: "Contracte",
  "Template-uri": "Template-uri",
  Clienți: "Clienți",
  Conturi: "Utilizatori",
  "Cereri parolă": "Cereri parolă",
  Companie: "Date firmă",
  Profil: "Contul meu",
};

export const pageTitles: Record<Tab, { title: string; subtitle: string }> = {
  Dashboard: {
    title: "Prezentare generală",
    subtitle: "Tot ce ai nevoie pentru o zi bine organizată.",
  },
  Rezervări: {
    title: "Rezervări",
    subtitle: "Disponibilitate, programări, predări și returnări.",
  },
  Flotă: {
    title: "Flotă auto",
    subtitle: "Administrare vehicule, documente și disponibilitate.",
  },
  Întreținere: {
    title: "Întreținere și daune",
    subtitle: "Istoric service, reparații și rapoarte de daună pe vehicul.",
  },
  Documente: {
    title: "Contracte",
    subtitle: "Toate contractele generate, completate automat din rezervări.",
  },
  "Template-uri": {
    title: "Template-uri",
    subtitle: "Modelele de document din care se generează contractele.",
  },
  Clienți: {
    title: "Clienți",
    subtitle: "Fișe complete, conturi bancare și istoric.",
  },
  Conturi: {
    title: "Utilizatori și roluri",
    subtitle: "Acces, roluri personalizate și conturi pentru echipa ta.",
  },
  "Cereri parolă": {
    title: "Cereri de schimbare parolă",
    subtitle: "Aprobă sau respinge cererile utilizatorilor de a-și schimba parola.",
  },
  Companie: {
    title: "Date firmă",
    subtitle: "CUI, adresă și reprezentantul legal folosite în contracte.",
  },
  Profil: {
    title: "Contul meu",
    subtitle: "Datele contului, parola și sesiunile active.",
  },
};
