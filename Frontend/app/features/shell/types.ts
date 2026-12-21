export type Tab =
  | "Dashboard"
  | "Clienți"
  | "Rezervări"
  | "Calendar"
  | "Încasări"
  | "Rapoarte"
  | "Flotă"
  | "Întreținere"
  | "Documente"
  | "Template-uri"
  | "Conturi"
  | "Cereri parolă"
  | "Companie"
  | "eFactura"
  | "Profil";

export const tabSlugs: Record<Tab, string> = {
  Dashboard: "dashboard",
  Rezervări: "rezervari",
  Calendar: "calendar",
  Încasări: "incasari",
  Rapoarte: "rapoarte",
  Flotă: "flota",
  Întreținere: "intretinere",
  Documente: "contracte",
  "Template-uri": "templateuri",
  Clienți: "clienti",
  Conturi: "utilizatori",
  "Cereri parolă": "cereri-parola",
  Companie: "firma",
  eFactura: "efactura",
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
  // Întoarcerea din autorizarea ANAF (?code=…&state=ef… sau ?anaf=…) deschide pagina firmei, unde e conexiunea.
  if (/^ef[0-9a-f]{32}/.test(params.get("state") || "") || params.has("anaf")) return "Companie";
  return tabFromSlug(params.get("tab"), params.get("view"));
}

export const tabLabels: Record<Tab, string> = {
  Dashboard: "Prezentare generală",
  Rezervări: "Rezervări",
  Calendar: "Calendar",
  Încasări: "Încasări",
  Rapoarte: "Rapoarte",
  Flotă: "Resurse",
  Întreținere: "Întreținere",
  Documente: "Contracte",
  "Template-uri": "Template-uri",
  Clienți: "Clienți",
  Conturi: "Utilizatori",
  "Cereri parolă": "Cereri parolă",
  Companie: "Companie",
  eFactura: "eFactura",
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
  Calendar: {
    title: "Calendar",
    subtitle: "Ocuparea tuturor resurselor pe zile: rezervări, închirieri în curs și blocaje.",
  },
  Încasări: {
    title: "Încasări",
    subtitle: "Plăți, restituiri, garanții, restanțe și cursul BNR.",
  },
  Rapoarte: {
    title: "Rapoarte",
    subtitle: "Venit, grad de ocupare și costuri pe resursă, în RON.",
  },
  Flotă: {
    title: "Resurse",
    subtitle: "Vehicule, apartamente și utilaje: locații, documente și disponibilitate.",
  },
  Întreținere: {
    title: "Întreținere și daune",
    subtitle: "Istoric service, reparații și rapoarte de daună pe resursă.",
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
    title: "Companie",
    subtitle: "Datele firmei, ce închiriați și integrarea cu ANAF (RO e-Factura).",
  },
  eFactura: {
    title: "eFactura",
    subtitle: "Facturile primite și trimise prin SPV.",
  },
  Profil: {
    title: "Contul meu",
    subtitle: "Datele contului, parola și sesiunile active.",
  },
};
