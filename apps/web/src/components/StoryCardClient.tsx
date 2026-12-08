"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CATALYST_TAXONOMY, type AttributedAnomaly } from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import {
  fetchApi,
  formatPct,
  formatUsd,
  type EventLookupResponse,
} from "../lib/api-client";

const DEMO_FALLBACK: AttributedAnomaly = {
  anomaly: {
    id: "demo-event",
    assetId: "solana",
    symbol: "SOL",
    window: "1h",
    detectedAt: new Date().toISOString(),
    timestampMs: Date.now(),
    direction: "up",
    priceUsd: 214.8,
    returnPct: 7.85,
    zScore: 3.42,
    realizedVolatilityPct: 14.6,
    volumeRatioVs7dMa: 3.9,
    severity: "high",
    triggerReason: "both",
    divergence: {
      benchmarkId: "bitcoin",
      benchmarkReturnPct: 0.4,
      estimatedBeta: 1.15,
      expectedReturnPct: 0.46,
      residualReturnPct: 7.39,
      residualZScore: 3.18,
      isIdiosyncratic: true,
    },
  },
  attribution: {
    eventId: "demo-event",
    assetId: "solana",
    symbol: "SOL",
    primaryCatalystTag: "CHAIN_UPGRADE",
    secondaryTags: [],
    confidenceScore: 91,
    explanation:
      "SOL surged +7.85% (+3.42σ, 3.9x 7d volume) following the Firedancer Mainnet Validator Client release milestone.",
    isMarketBeta: false,
    sources: [
      {
        title: "Firedancer Mainnet Validator Release",
        sourceName: "GitHub (firedancer-io/firedancer)",
        url: "https://github.com/firedancer-io/firedancer/releases",
        occurredAt: new Date().toISOString(),
      },
    ],
    modelUsed: "gemini-3.5-flash-lite",
    attributedAt: new Date().toISOString(),
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = word;
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}

export function StoryCardClient({ eventId }: { eventId: string }) {
  const [item, setItem] = useState<AttributedAnomaly | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetchApi<EventLookupResponse>(
      `/api/v1/attributions/event/${encodeURIComponent(eventId)}`,
    )
      .then((res) => {
        if (active) {
          setItem(res.item);
          setIsDemo(false);
        }
      })
      .catch(() => {
        if (active) {
          setItem(DEMO_FALLBACK);
          setIsDemo(true);
        }
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  const card = item ?? DEMO_FALLBACK;
  const meta = CATALYST_TAXONOMY[card.attribution.primaryCatalystTag];

  const handleDownloadPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Dark institutional gradient background
    const grad = ctx.createLinearGradient(0, 0, 1200, 630);
    grad.addColorStop(0, "#070b14");
    grad.addColorStop(1, "#111b33");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 630);

    // Border
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 1152, 582);

    // Header
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText("SOLVISION • VOLATILITY STORY CARD", 64, 86);

    ctx.fillStyle = "#8dc63f";
    ctx.font = "600 20px system-ui, sans-serif";
    ctx.fillText("● Data powered by CoinGecko API", 805, 86);

    // Asset + Move
    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 72px system-ui, sans-serif";
    ctx.fillText(card.anomaly.symbol, 64, 190);

    const moveColor = card.anomaly.returnPct >= 0 ? "#22c55e" : "#ef4444";
    ctx.fillStyle = moveColor;
    ctx.font = "800 64px system-ui, sans-serif";
    ctx.fillText(formatPct(card.anomaly.returnPct), 300, 188);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 28px system-ui, sans-serif";
    ctx.fillText(
      `${card.anomaly.zScore > 0 ? "+" : ""}${card.anomaly.zScore}σ  •  ${card.anomaly.volumeRatioVs7dMa}x Vol  •  ${formatUsd(card.anomaly.priceUsd)}`,
      64,
      246,
    );

    // Catalyst Pill
    ctx.fillStyle = `${meta.colorHex}33`;
    ctx.fillRect(64, 282, 420, 52);
    ctx.strokeStyle = meta.colorHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 282, 420, 52);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.fillText(
      `${meta.label}  •  ${card.attribution.confidenceScore}% Confidence`,
      84,
      316,
    );

    // Grounded Explanation
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "500 30px system-ui, sans-serif";
    wrapCanvasText(ctx, card.attribution.explanation, 64, 398, 1070, 44);

    // Footer
    ctx.fillStyle = "#64748b";
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillText(
      `Detected: ${new Date(card.anomaly.detectedAt).toUTCString()}  •  Model: ${card.attribution.modelUsed}`,
      64,
      568,
    );

    const link = document.createElement("a");
    link.download = `${card.anomaly.symbol.toLowerCase()}-volatility-story.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyEmbed = async () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const snippet = `<iframe src="${origin}/embed/${encodeURIComponent(card.anomaly.id)}" width="680" height="380" frameborder="0" style="border-radius:16px;"></iframe>`;
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={{ maxWidth: "740px", margin: "12px auto", display: "grid", gap: "18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link href={`/assets/${card.anomaly.assetId}`} style={{ color: "#60a5fa", fontSize: "0.86rem" }}>
          ← View {card.anomaly.symbol} Deep Dive
        </Link>
        {isDemo && (
          <span style={{ fontSize: "0.78rem", color: "#f59e0b" }}>
            Preview Mode (event ID not in SQLite yet)
          </span>
        )}
      </div>

      {/* Shareable 16:9 Story Card */}
      <article
        style={{
          background: "linear-gradient(135deg, #0b1222 0%, #121d36 100%)",
          border: `1px solid ${meta.colorHex}66`,
          borderRadius: "18px",
          padding: "28px",
          display: "grid",
          gap: "18px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <span
            style={{
              fontSize: "0.76rem",
              letterSpacing: "0.08em",
              color: "var(--muted)",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
          >
            SolVision • Volatility Story Card
          </span>
          <CoinGeckoAttribution compact />
        </div>

        <div style={{ display: "flex", alignItems: "baseline", gap: "16px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "2.4rem", fontWeight: 800 }}>{card.anomaly.symbol}</span>
          <span
            className="tabular"
            style={{
              fontSize: "2.1rem",
              fontWeight: 800,
              color: card.anomaly.returnPct >= 0 ? "var(--green)" : "var(--red)",
            }}
          >
            {formatPct(card.anomaly.returnPct)}
          </span>
          <span className="tabular" style={{ color: "#cbd5e1", fontSize: "1rem" }}>
            {card.anomaly.zScore > 0 ? "+" : ""}
            {card.anomaly.zScore}σ • {card.anomaly.volumeRatioVs7dMa}x 7d Vol •{" "}
            {formatUsd(card.anomaly.priceUsd)}
          </span>
        </div>

        <div>
          <CatalystBadge
            tag={card.attribution.primaryCatalystTag}
            confidenceScore={card.attribution.confidenceScore}
          />
        </div>

        <p style={{ fontSize: "1.08rem", color: "#f1f5f9", lineHeight: 1.55 }}>
          {card.attribution.explanation}
        </p>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            borderTop: "1px solid var(--border)",
            paddingTop: "12px",
            fontSize: "0.78rem",
            color: "var(--muted)",
          }}
        >
          <span>
            {new Date(card.anomaly.detectedAt).toLocaleString()} • Window: {card.anomaly.window}
          </span>
          <span>Model: {card.attribution.modelUsed}</span>
        </div>
      </article>

      {/* Export Controls */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primary" onClick={handleDownloadPng}>
          Download Shareable Card (PNG)
        </button>
        <button type="button" className="btn" onClick={() => void handleCopyEmbed()}>
          {copied ? "Copied <iframe> Snippet!" : "Copy <iframe> Embed Code"}
        </button>
      </div>
    </div>
  );
}
