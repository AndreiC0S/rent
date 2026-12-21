import type { ReactNode } from "react";
import type { Tab } from "../types";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="nav-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icons: Record<Tab, ReactNode> = {
  Dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  Rezervări: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
      <path d="M8.5 14h3M14.5 14h1M8.5 17h7" />
    </>
  ),
  Calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3.5v3M16 3.5v3" />
      <path d="M7 13.5h4M7 16.5h7M13 13.5h4" />
    </>
  ),
  Încasări: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 9.5v5M17.5 9.5v5" />
    </>
  ),
  Rapoarte: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 16v-4M12 16V8M16 16v-6" />
    </>
  ),
  Flotă: (
    <>
      <path d="M4 15.5h16" />
      <path d="M5.5 15.5 7 9.5h10l1.5 6" />
      <path d="M7.5 9.5 8.8 6.8A1.5 1.5 0 0 1 10.2 6h3.6a1.5 1.5 0 0 1 1.4.8L16.5 9.5" />
      <circle cx="7.5" cy="15.5" r="1.6" />
      <circle cx="16.5" cy="15.5" r="1.6" />
    </>
  ),
  Întreținere: (
    <>
      <path d="M14.7 6.3a3.5 3.5 0 0 0-4.9 4.9L4.5 16.5a1.6 1.6 0 0 0 2.3 2.3l5.3-5.3a3.5 3.5 0 0 0 4.9-4.9l-2.1 2.1-1.8-.6-.6-1.8 2.2-2z" />
    </>
  ),
  Documente: (
    <>
      <path d="M7 3.5h7.5L19 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
      <path d="M14 3.5V8h5" />
      <path d="M9 12.5h6M9 16h6" />
    </>
  ),
  "Template-uri": (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M8 8h8M8 12h4" />
      <path d="M14.5 15.5h3M16 14v3" />
    </>
  ),
  Clienți: (
    <>
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
    </>
  ),
  Conturi: (
    <>
      <circle cx="9" cy="8.5" r="2.75" />
      <circle cx="16.5" cy="9.5" r="2.25" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M13.5 19a4.5 4.5 0 0 1 7 0" />
    </>
  ),
  "Cereri parolă": (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5" />
    </>
  ),
  Companie: (
    <>
      <rect x="5" y="3.5" width="10" height="17" rx="1" />
      <path d="M15 20v-5h4.5v5M15 8.5h2M15 12h2M7.5 7h2M11 7h2M7.5 10.5h2M11 10.5h2M7.5 14h2M11 14h2" />
    </>
  ),
  eFactura: (
    <>
      <path d="M6.5 3.5h8l4 4v13h-12z" />
      <path d="M14.5 3.5v4h4M9.5 12h5M9.5 15.5h5M9.5 8.5h2" />
    </>
  ),
  Profil: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.8 6.8l1.6 1.6M17.6 15.6l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.8 17.2l1.6-1.6M17.6 8.4l1.6-1.6" />
    </>
  ),
};

export function NavIcon({ tab }: { tab: Tab }) {
  return <Icon>{icons[tab]}</Icon>;
}

export function LogoutIcon() {
  return (
    <Icon>
      <path d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3" />
      <path d="M10 16.5 5.5 12 10 7.5M5.5 12h10" />
    </Icon>
  );
}
