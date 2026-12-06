import type { Metadata } from "next";
import Link from "next/link";
import { CoinGeckoAttribution } from "../components/CoinGeckoAttribution";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crypto & On-Chain RWA Volatility Attribution Engine",
  description:
    "Detect abnormal volatility across Solana tokens, major crypto, and tokenized RWAs — paired automatically with categorized root causes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header
          style={{
            borderBottom: "1px solid var(--border)",
            padding: "14px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "var(--surface)",
          }}
        >
          <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
            <Link href="/" style={{ fontWeight: 700, fontSize: "1.05rem" }}>
              Volatility Attribution Engine
            </Link>
            <nav style={{ display: "flex", gap: "16px", color: "var(--muted)", fontSize: "0.9rem" }}>
              <Link href="/">Screener</Link>
              <Link href="/news">News Impact</Link>
              <Link href="/radar">72h Risk Radar</Link>
              <Link href="/assets/solana">SOL Deep Dive</Link>
            </nav>
          </div>
          <CoinGeckoAttribution compact />
        </header>

        <main style={{ maxWidth: "1280px", margin: "0 auto", padding: "24px" }}>
          {children}
        </main>

        <footer
          style={{
            borderTop: "1px solid var(--border)",
            marginTop: "48px",
            padding: "16px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "var(--muted)",
            fontSize: "0.85rem",
          }}
        >
          <span>Built for Long Tail: CoinGecko API Hackathon on Solana</span>
          <CoinGeckoAttribution />
        </footer>
      </body>
    </html>
  );
}
