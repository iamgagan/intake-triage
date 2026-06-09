import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Intake Triage",
  description: "Internal intake-triage tool",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className="topnav">
          <Link href="/intakes" className="topnav__brand">
            Intake Triage
          </Link>
          <nav className="topnav__links">
            <Link href="/intakes">Intakes</Link>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/intakes/new">New intake</Link>
          </nav>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
