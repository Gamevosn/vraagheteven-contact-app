import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "VraagHetEven Contact App",
  description:
    "Outreach CRM voor VraagHetEven met contactbeheer, opvolging, templates en CSV-export."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
