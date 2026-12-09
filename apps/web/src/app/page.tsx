import { Suspense } from "react";
import Link from "next/link";
import { ProductsClient } from "../components/ProductsClient";

export default function HomePage() {
  return (
    <div style={{ display: "grid", gap: "44px", paddingBottom: "40px" }}>
      {/* Editorial Hero (Sphere / Inflight inspired) */}
      <section
        style={{
          padding: "clamp(24px, 4vw, 48px) 0 10px",
          display: "grid",
          gap: "22px",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            alignSelf: "start",
            width: "fit-content",
            padding: "5px 12px",
            borderRadius: "999px",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            background: "rgba(255, 255, 255, 0.04)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "0.74rem",
            color: "#cbd5e1",
          }}
        >
          <span
            style={{
              width: "7px",
              height: "7px",
              borderRadius: "50%",
              background: "#22c55e",
              boxShadow: "0 0 8px rgba(34, 197, 94, 0.8)",
            }}
          />
          <span>LIVE ON SOLANA · DATA POWERED BY COINGECKO API</span>
        </div>

        <h1
          style={{
            fontSize: "clamp(2.2rem, 4.8vw, 3.85rem)",
            fontWeight: 500,
            letterSpacing: "-0.035em",
            lineHeight: 1.06,
            color: "#ffffff",
            maxWidth: "880px",
          }}
        >
          Know why Solana, crypto &amp; RWAs move—
          <span
            style={{
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontStyle: "italic",
              fontWeight: 400,
              color: "#cbd5e1",
            }}
          >
            the moment it happens.
          </span>
        </h1>

        <p
          style={{
            fontSize: "clamp(0.98rem, 1.3vw, 1.12rem)",
            color: "#94a3b8",
            lineHeight: 1.65,
            maxWidth: "720px",
          }}
        >
          SolVision is a real-time volatility attribution suite unifying CoinGecko Pro market
          depth, Helius Solana on-chain flows, and grounded Gemini attribution across four
          surfaces: Web Dashboard, Chrome Popup Extension, REST API, and Agent MCP Server.
        </p>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", paddingTop: "4px" }}>
          <Link
            href="/screener?tab=all"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "11px 22px",
              borderRadius: "999px",
              background: "#ffffff",
              color: "#05070d",
              fontWeight: 700,
              fontSize: "0.88rem",
            }}
          >
            Launch Live Screener →
          </Link>
          <Link
            href="/api-reference"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "11px 22px",
              borderRadius: "999px",
              border: "1px solid rgba(255, 255, 255, 0.22)",
              background: "rgba(255, 255, 255, 0.04)",
              color: "#f8fafc",
              fontWeight: 600,
              fontSize: "0.88rem",
            }}
          >
            Interactive API &amp; MCP Docs
          </Link>
          <Link
            href="/news"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "11px 20px",
              borderRadius: "999px",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              color: "#cbd5e1",
              fontWeight: 500,
              fontSize: "0.88rem",
            }}
          >
            News &amp; Catalyst Hub
          </Link>
        </div>

        {/* Stat Bar (Inflight / Sphere minimalist metrics strip) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "12px",
            marginTop: "14px",
            paddingTop: "20px",
            borderTop: "1px solid rgba(255, 255, 255, 0.09)",
          }}
        >
          {[
            { value: "30 Assets", label: "Solana L1/DeFi, Majors & Tokenized RWAs" },
            { value: "5 Catalysts", label: "Macro, Upgrades, Unstakes, Whales, Upcoming" },
            { value: "90-Day DNA", label: "Historical >5% Move Attribution Fingerprints" },
            { value: "4 Surfaces", label: "Web App · Chrome Popup · REST API · MCP" },
          ].map((stat) => (
            <div key={stat.value} style={{ display: "grid", gap: "3px" }}>
              <span
                style={{
                  fontSize: "1.18rem",
                  fontWeight: 700,
                  color: "#ffffff",
                  letterSpacing: "-0.02em",
                }}
              >
                {stat.value}
              </span>
              <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Main 4-Product IDE Showcase */}
      <Suspense fallback={<div className="panel" style={{ minHeight: "520px" }} />}>
        <ProductsClient />
      </Suspense>

      {/* Editorial Pull Quote (Sphere / Inflight style) */}
      <section
        className="panel"
        style={{
          padding: "clamp(24px, 3.5vw, 42px)",
          background:
            "linear-gradient(135deg, rgba(15, 23, 42, 0.85), rgba(9, 12, 20, 0.92))",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          display: "grid",
          gap: "16px",
        }}
      >
        <div
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "0.76rem",
            color: "#f97316",
            letterSpacing: "0.04em",
          }}
        >
          {"// thesis"}
        </div>
        <blockquote
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontStyle: "italic",
            fontSize: "clamp(1.25rem, 2.3vw, 1.8rem)",
            lineHeight: 1.4,
            color: "#f8fafc",
            maxWidth: "920px",
          }}
        >
          &ldquo;Price candles tell you what moved. SolVision tells you why—separating real
          idiosyncratic catalysts like quantum headlines, Firedancer releases, and Solana epoch
          unstakes from broad BTC market beta.&rdquo;
        </blockquote>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            fontSize: "0.82rem",
            color: "#94a3b8",
          }}
        >
          <span>
            <strong style={{ color: "#e2e8f0" }}>SolVision Attribution Engine</strong> — Built
            for Long Tail: CoinGecko API Hackathon on Solana
          </span>
          <Link href="/screener?tab=all" style={{ color: "#60a5fa", fontWeight: 600 }}>
            Inspect Live Z-Scores →
          </Link>
        </div>
      </section>

      {/* Direct Navigation Cards to All SolVision Sections */}
      <section style={{ display: "grid", gap: "14px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <h2 style={{ fontSize: "1.35rem", fontWeight: 600, color: "#ffffff" }}>
            Explore the SolVision Platform
          </h2>
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              fontSize: "0.76rem",
              color: "#94a3b8",
            }}
          >
            {"// jump straight into live data"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: "14px",
          }}
        >
          {[
            {
              tag: "SCREENER",
              title: "Live Volatility Screener",
              desc: "30 assets sorted by Market Cap with 1h/24h/7d changes, Z-scores, Narrative Carousel, and Helius wallet scanner.",
              href: "/screener?tab=all",
            },
            {
              tag: "NEWS HUB",
              title: "News & Catalyst Hub",
              desc: "Deduplicated macro, quantum, upgrade, unstake, whale, and upcoming news paired with impacted token prices.",
              href: "/news",
            },
            {
              tag: "DEEP DIVE",
              title: "Asset Charts & 90d DNA",
              desc: "Interactive 1h–Max TradingView Lightweight Charts, token search, and 90-day historical Volatility DNA breakdown.",
              href: "/assets/solana",
            },
            {
              tag: "DEVELOPERS",
              title: "API & MCP Reference",
              desc: "Interactive CoinGecko-style docs with live prompt testing against https://sol-vision.onrender.com and MCP tools.",
              href: "/api-reference",
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="panel"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
                transition: "border-color 0.15s ease, transform 0.15s ease",
              }}
            >
              <div style={{ display: "grid", gap: "8px" }}>
                <span
                  style={{
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                    fontSize: "0.7rem",
                    color: "#60a5fa",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                  }}
                >
                  {card.tag}
                </span>
                <strong style={{ fontSize: "1.02rem", color: "#ffffff" }}>{card.title}</strong>
                <p style={{ fontSize: "0.84rem", color: "#94a3b8", lineHeight: 1.55 }}>
                  {card.desc}
                </p>
              </div>
              <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#e2e8f0" }}>
                Open {card.title.split(" ")[0]} →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
