import type { Metadata } from "next";
import GhostFibers from "../components/GhostFibers";
import { TopHeader } from "../components/TopHeader";
import { WalletProvider } from "../components/WalletContext";
import { CoinGeckoAttribution } from "../components/CoinGeckoAttribution";
import "./globals.css";

export const metadata: Metadata = {
  title: "VoliTrack — Crypto & On-Chain RWA Volatility Attribution Engine",
  description:
    "Detect abnormal volatility across Solana tokens, major crypto assets, and tokenized RWAs — paired automatically with categorized root causes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {/* Full-Page White-Line GhostFibers Background */}
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 0,
            pointerEvents: "none",
          }}
        >
          <GhostFibers
            glowColor="#ffffff"
            lineColor="#ffffff"
            secondaryColor="#cbd5e1"
            layers={3}
            twist={1.2}
            threads={72}
            fiberStyle="lines"
            depthOfField={0.85}
            hoverEffect="focus"
            intro={true}
            mouseInteraction={true}
            brightness={0.48}
            glow={0.5}
          />
        </div>

        {/* Foreground Application Shell */}
        <WalletProvider>
          <div
            style={{
              position: "relative",
              zIndex: 1,
              minHeight: "100vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <TopHeader />

            <main className="app-main">
              {children}
            </main>

            <footer
              style={{
                borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                marginTop: "48px",
                padding: "14px clamp(12px, 2.2vw, 28px)",
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                background: "rgba(5, 7, 13, 0.72)",
                backdropFilter: "blur(10px)",
              }}
            >
              <CoinGeckoAttribution />
            </footer>
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
