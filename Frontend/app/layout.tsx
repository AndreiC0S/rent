import type { Metadata } from "next";
import "./styles.css";
export const metadata: Metadata = {
  title: "Rent Desk · Administrare rent-a-car",
  description: "Flotă, disponibilitate și rezervări auto.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro">
      <body>{children}</body>
    </html>
  );
}
