"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type ProductId = "web" | "extension" | "api" | "mcp";

interface CliStep {
  command: string;
  statusLine: string;
  outputLines: string[];
}

interface ProductSpec {
  id: ProductId;
  label: string;
  fileName: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  description: string;
  typeLabel: string;
  stackLabel: string;
  ctaLabel: string;
  ctaHref: string;
  ctaExternal?: boolean;
  secondaryLabel?: string;
  secondaryHref?: string;
  videoSrc: string;
  videoHint: string;
  cli?: {
    shellTitle: string;
    copyCommand: string;
    steps: CliStep[];
  };
}

const PRODUCTS: ProductSpec[] = [
  {
    id: "web",
    label: "Web App",
    fileName: "dashboard.tsx",
    eyebrow: "// web dashboard",
    headline: "Full-spectrum volatility radar for Solana & RWAs",
    subtitle: "# Real-time screener, News Hub & TradingView Deep Dive",
    description:
      "SolVision Web unifies a 30-asset CoinGecko screener, cross-asset narrative rotation carousel, 5-category deduplicated News Hub, Helius Solana wallet scanner, and 90-day Volatility DNA charts into one responsive dark terminal.",
    typeLabel: "Web Application",
    stackLabel: "Next.js 15, TradingView, Helius RPC, CoinGecko Pro",
    ctaLabel: "Open Live Screener",
    ctaHref: "/screener?tab=all",
    secondaryLabel: "Explore SOL Deep Dive",
    secondaryHref: "/assets/solana",
    videoSrc: "/videos/web-preview.mp4",
    videoHint: "apps/web/public/videos/web-preview.mp4",
  },
  {
    id: "extension",
    label: "Chrome Extension",
    fileName: "popup.tsx",
    eyebrow: "// browser popup",
    headline: "400px price charts & catalysts on any trading tab",
    subtitle: "# Compact MV3 popup + floating overlays on CoinGecko, Jupiter & X",
    description:
      "Click the SolVision icon from any tab for an instant compact popup with per-asset SVG price charts (24H / 7D / 1M / 1Y), market cap sorting, 90-day Volatility DNA, and deduplicated catalyst news—plus cashtag overlays on X, DexScreener, Birdeye, and CoinGecko.",
    typeLabel: "Chrome MV3 Extension",
    stackLabel: "TypeScript, Chrome MV3 Popup, Shadow DOM, CoinGecko API",
    ctaLabel: "Open Live Web App",
    ctaHref: "https://solvision-web.vercel.app/",
    ctaExternal: true,
    secondaryLabel: "Inspect SOL Catalyst",
    secondaryHref: "/assets/solana",
    videoSrc: "/videos/extension-preview.mp4",
    videoHint: "apps/web/public/videos/extension-preview.mp4",
  },
  {
    id: "api",
    label: "REST API",
    fileName: "screener.sh",
    eyebrow: "// cli & rest api",
    headline: "Sub-second CoinGecko + Gemini attribution endpoints",
    subtitle: "# Cached Hono REST API with rate limiting & Z-score engine",
    description:
      "Query real-time 1h–Max volatility statistics, deduplicated catalysts, 72h Risk Radar, and Helius wallet exposure via clean JSON endpoints protected by multi-tier caching and IP rate limits.",
    typeLabel: "REST API Service",
    stackLabel: "Hono, Node 22 SQLite, CoinGecko Pro, Gemini 3.5 Flash Lite",
    ctaLabel: "Try Live in API Reference",
    ctaHref: "/api-reference?mode=api",
    secondaryLabel: "Inspect /health ↗",
    secondaryHref: "https://sol-vision.onrender.com/health",
    videoSrc: "/videos/api-preview.mp4",
    videoHint: "apps/web/public/videos/api-preview.mp4",
    cli: {
      shellTitle: "zsh — solvision-api",
      copyCommand: `curl -s "https://sol-vision.onrender.com/api/v1/screener/solana/volatility?window=1h" | jq`,
      steps: [
        {
          command: `curl -s "https://sol-vision.onrender.com/api/v1/screener/solana/volatility?window=1h" | jq`,
          statusLine: "HTTP/2 200 OK · 82ms · CoinGecko Pro TTL cache HIT",
          outputLines: [
            "{",
            '  "asset": { "id": "solana", "symbol": "SOL", "sector": "L1" },',
            '  "stats": { "returnPct": 6.84, "zScore": 3.42, "regime": "HIGH_VOL" },',
            '  "topAnomaly": {',
            '    "primaryCatalystTag": "CHAIN_UPGRADE",',
            '    "confidenceScore": 91,',
            '    "explanation": "SOL broke +6.84% (+3.42σ) after Firedancer validator release."',
            "  },",
            '  "attribution": "Data powered by CoinGecko API"',
            "}",
          ],
        },
        {
          command: `curl -s "https://sol-vision.onrender.com/api/v1/news/impact?limit=1" | jq '.items[0]'`,
          statusLine: "HTTP/2 200 OK · 41ms · 5m SWR deduplicated feed",
          outputLines: [
            "{",
            '  "catalystCategory": "NEWS_SHOCK",',
            '  "themeLabel": "Quantum / Cryptography",',
            '  "title": "Accelerated ECC/RSA quantum risk sparks rotation into ZEC & PAXG",',
            '  "affectedTokens": [{ "symbol": "BTC", "change24hPct": -4.8 }, { "symbol": "ZEC", "change24hPct": 11.4 }]',
            "}",
          ],
        },
      ],
    },
  },
  {
    id: "mcp",
    label: "MCP Server",
    fileName: "solvision.mcp.ts",
    eyebrow: "// agent mcp cli",
    headline: "Native MCP tool server for Claude, Cursor & agents",
    subtitle: "# 4 live Model Context Protocol tools over stdio",
    description:
      "Give any MCP-compatible AI assistant direct access to SolVision's live attribution engine—query why an asset is moving, pull 90-day Volatility DNA, scan upcoming 72h unlock/upgrade risks, or audit a Solana wallet.",
    typeLabel: "MCP Stdio Server",
    stackLabel: "@modelcontextprotocol/sdk, Zod, CoinGecko API, Helius RPC",
    ctaLabel: "Test MCP in Interactive Docs",
    ctaHref: "/api-reference?mode=mcp",
    secondaryLabel: "Open 72h Risk Radar",
    secondaryHref: "/radar",
    videoSrc: "/videos/mcp-preview.mp4",
    videoHint: "apps/web/public/videos/mcp-preview.mp4",
    cli: {
      shellTitle: "mcp — @cvae/mcp-server",
      copyCommand: "npm run mcp",
      steps: [
        {
          command: "npm run mcp",
          statusLine:
            "[solvision-mcp] Connected via stdio · 4 tools registered (why_is_asset_moving, get_volatility_dna, get_upcoming_risks, scan_solana_wallet)",
          outputLines: [
            '→ agent/call  why_is_asset_moving({ "symbol": "NVDAx" })',
            "← tool/result (114ms):",
            "{",
            '  "symbol": "NVDAx",',
            '  "move24hPct": -7.84,',
            '  "primaryCatalystTag": "NEWS_SHOCK",',
            '  "confidenceScore": 89,',
            '  "summary": "Solana tokenized NVDA tracked Nasdaq semiconductor drawdown & macro quantum risk.",',
            '  "attribution": "Data powered by CoinGecko API"',
            "}",
          ],
        },
        {
          command: 'mcp-call get_volatility_dna --asset "solana" --days 90',
          statusLine: "[solvision-mcp] Aggregated 90-day historical shocks (>5% moves)",
          outputLines: [
            "{",
            '  "assetId": "solana", "totalSignificantMoves": 12,',
            '  "breakdown": [',
            '    { "category": "NEWS_SHOCK", "sharePct": 42 },',
            '    { "category": "CHAIN_UPGRADE", "sharePct": 25 },',
            '    { "category": "UNSTAKE_PRESSURE", "sharePct": 17 }',
            "  ]",
            "}",
          ],
        },
      ],
    },
  },
];

function AnimatedCliEmulator({
  shellTitle,
  copyCommand,
  steps,
  paused,
}: {
  shellTitle: string;
  copyCommand: string;
  steps: CliStep[];
  paused: boolean;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [revealedLines, setRevealedLines] = useState(0);
  const [copied, setCopied] = useState(false);

  const current = steps[stepIdx] ?? steps[0]!;

  useEffect(() => {
    setStepIdx(0);
    setTypedChars(0);
    setRevealedLines(0);
  }, [shellTitle]);

  useEffect(() => {
    if (paused) return;

    if (typedChars < current.command.length) {
      const t = setTimeout(() => setTypedChars((n) => n + 1), 24);
      return () => clearTimeout(t);
    }

    // +1 for statusLine, then each output line — plays ONCE per selection (no auto-loop)
    const totalReveal = current.outputLines.length + 1;
    if (revealedLines < totalReveal) {
      const delay = revealedLines === 0 ? 260 : 95;
      const t = setTimeout(() => setRevealedLines((n) => n + 1), delay);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [paused, typedChars, revealedLines, current]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const handleReplay = () => {
    setTypedChars(0);
    setRevealedLines(0);
  };

  return (
    <div className="cli-window">
      <div className="cli-header">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ display: "inline-flex", gap: "5px" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f59e0b" }} />
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          </span>
          <span>{shellTitle}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button
            type="button"
            onClick={handleReplay}
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "#cbd5e1",
              borderRadius: "5px",
              padding: "2px 7px",
              fontSize: "0.7rem",
              cursor: "pointer",
            }}
          >
            Replay
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            style={{
              background: copied ? "rgba(34,197,94,0.2)" : "transparent",
              border: `1px solid ${copied ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.12)"}`,
              color: copied ? "#86efac" : "#cbd5e1",
              borderRadius: "5px",
              padding: "2px 7px",
              fontSize: "0.7rem",
              cursor: "pointer",
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="cli-body">
        <div>
          <span style={{ color: "#f97316", fontWeight: 700 }}>$ </span>
          <span style={{ color: "#f8fafc" }}>{current.command.slice(0, typedChars)}</span>
          {typedChars < current.command.length && <span className="cli-cursor" />}
        </div>

        {revealedLines >= 1 && (
          <div style={{ color: "#38bdf8", marginTop: "8px", fontSize: "0.72rem" }}>
            {current.statusLine}
          </div>
        )}

        {revealedLines >= 2 && (
          <div style={{ marginTop: "6px", color: "#a7f3d0" }}>
            {current.outputLines.slice(0, revealedLines - 1).map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Fallback minimalist animated previews styled after the Selected Work reference
 * whenever a user-recorded .mp4 video has not been dropped into public/videos/ yet.
 */
function AnimatedStageFallback({ productId }: { productId: ProductId }) {
  if (productId === "api") {
    return (
      <div
        style={{
          width: "100%",
          maxWidth: "680px",
          display: "grid",
          gridTemplateColumns: "155px 150px 1fr",
          alignItems: "center",
          gap: "12px",
        }}
      >
        {/* Left mini terminal node */}
        <div
          style={{
            borderRadius: "8px",
            border: "1px solid rgba(255,255,255,0.14)",
            background: "#0f1219",
            padding: "10px",
            fontSize: "0.68rem",
            fontFamily: "ui-monospace, monospace",
            color: "#94a3b8",
          }}
        >
          <div style={{ color: "#f8fafc", fontWeight: 700, marginBottom: "6px" }}>
            GET /volatility
          </div>
          <div>window: &quot;1h&quot;</div>
          <div>cache: TTL 60s</div>
          <div style={{ color: "#22c55e", marginTop: "6px" }}>● 200 OK · 82ms</div>
        </div>

        {/* Center pipeline toggle (like reference Cloudflare toggle) */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: 700,
              color: "#e2e8f0",
              marginBottom: "8px",
              letterSpacing: "0.04em",
            }}
          >
            SOLVISION API
          </div>
          <div style={{ position: "relative", height: "24px", display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: "100%",
                borderTop: "1px dotted rgba(255,255,255,0.3)",
              }}
            />
            <span
              style={{
                position: "absolute",
                left: 0,
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: "#ffffff",
                animation: "svTravel 2.4s linear infinite",
              }}
            />
            <span
              style={{
                position: "absolute",
                left: "50%",
                transform: "translateX(-50%)",
                width: "26px",
                height: "14px",
                borderRadius: "999px",
                background: "#f97316",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "flex-end",
                padding: "2px",
                boxShadow: "0 0 14px rgba(249,115,22,0.7)",
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#fff" }} />
            </span>
          </div>
          <div style={{ fontSize: "0.66rem", color: "#64748b", marginTop: "6px" }}>
            CoinGecko + Gemini
          </div>
        </div>

        {/* Right live volatility spike curve (echoing reference curve) */}
        <div style={{ position: "relative" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.68rem",
              fontFamily: "ui-monospace, monospace",
              color: "#94a3b8",
              marginBottom: "4px",
            }}
          >
            <span>+3.42σ spike</span>
            <span style={{ color: "#22c55e" }}>91% conf</span>
          </div>
          <svg viewBox="0 0 280 180" width="100%" height="180" style={{ display: "block" }}>
            <line
              x1="10"
              y1="142"
              x2="270"
              y2="142"
              stroke="rgba(255,255,255,0.16)"
              strokeDasharray="3 4"
            />
            <path
              d="M 10 156 C 65 154, 105 128, 138 26 C 168 118, 205 144, 266 140"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="620"
              style={{ animation: "svDrawLine 4.6s ease-in-out infinite" }}
            />
            <circle cx="138" cy="26" r="4.5" fill="#f97316" />
            <circle cx="266" cy="140" r="3.5" fill="#ffffff" />
          </svg>
        </div>
      </div>
    );
  }

  if (productId === "mcp") {
    return (
      <div
        style={{
          width: "100%",
          maxWidth: "640px",
          display: "grid",
          gap: "18px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            style={{
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.14)",
              background: "#10131b",
              padding: "14px",
            }}
          >
            <div style={{ fontSize: "0.7rem", color: "#94a3b8", fontFamily: "ui-monospace, monospace" }}>
              // mcp client
            </div>
            <div style={{ fontWeight: 700, color: "#f8fafc", marginTop: "4px" }}>
              Claude / Cursor / Agent
            </div>
            <div style={{ fontSize: "0.74rem", color: "#cbd5e1", marginTop: "6px" }}>
              &ldquo;Why did NVDAx drop -7.8% today?&rdquo;
            </div>
          </div>

          <div style={{ textAlign: "center", fontFamily: "ui-monospace, monospace", fontSize: "0.7rem", color: "#f97316" }}>
            <div>stdio JSON-RPC</div>
            <div style={{ fontSize: "1.1rem", animation: "svPulseRing 2s ease-in-out infinite" }}>⇄</div>
          </div>

          <div
            style={{
              borderRadius: "10px",
              border: "1px solid rgba(249,115,22,0.45)",
              background: "rgba(249,115,22,0.07)",
              padding: "14px",
            }}
          >
            <div style={{ fontSize: "0.7rem", color: "#fdba74", fontFamily: "ui-monospace, monospace" }}>
              // @cvae/mcp-server
            </div>
            <div style={{ fontWeight: 700, color: "#ffffff", marginTop: "4px" }}>
              SolVision MCP
            </div>
            <div style={{ fontSize: "0.72rem", color: "#e2e8f0", marginTop: "6px" }}>
              4 live attribution tools
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "10px",
            fontFamily: "ui-monospace, monospace",
            fontSize: "0.74rem",
          }}
        >
          {[
            { name: "why_is_asset_moving", desc: "Live Z-score + catalyst tag" },
            { name: "get_volatility_dna", desc: "90-day historical >5% drivers" },
            { name: "get_upcoming_risks", desc: "72h unlocks & chain upgrades" },
            { name: "scan_solana_wallet", desc: "Helius SPL holdings radar" },
          ].map((tool, i) => (
            <div
              key={tool.name}
              style={{
                borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.025)",
                padding: "10px 12px",
                animation: `svFloatSoft ${3.2 + i * 0.4}s ease-in-out infinite`,
              }}
            >
              <div style={{ color: "#60a5fa", fontWeight: 700 }}>{tool.name}()</div>
              <div style={{ color: "#94a3b8", fontSize: "0.7rem", marginTop: "3px" }}>
                {tool.desc}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (productId === "extension") {
    return (
      <div
        style={{
          width: "100%",
          maxWidth: "560px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "18px",
          flexWrap: "wrap",
        }}
      >
        {/* Simulated compact 400px Chrome popup */}
        <div
          style={{
            width: "290px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.16)",
            background: "#070b14",
            padding: "14px",
            boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
            animation: "svFloatSoft 4s ease-in-out infinite",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
            <span style={{ fontWeight: 800, fontSize: "0.86rem", color: "#fff" }}>
              <span style={{ color: "#60a5fa" }}>●</span> SolVision Popup
            </span>
            <span style={{ fontSize: "0.68rem", color: "#94a3b8", fontFamily: "ui-monospace, monospace" }}>
              400px MV3
            </span>
          </div>
          <div
            style={{
              borderRadius: "8px",
              border: "1px solid #1e293b",
              background: "#0b1222",
              padding: "10px",
              marginBottom: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "0.82rem" }}>
              <span>SOL · Solana</span>
              <span style={{ color: "#22c55e" }}>+6.84%</span>
            </div>
            <svg viewBox="0 0 240 68" width="100%" height="68" style={{ marginTop: "8px", display: "block" }}>
              <path
                d="M 4 54 L 38 48 L 76 52 L 112 36 L 146 40 L 184 18 L 214 22 L 236 10"
                fill="none"
                stroke="#22c55e"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="620"
                style={{ animation: "svDrawLine 4s ease-in-out infinite" }}
              />
              <circle cx="236" cy="10" r="3.5" fill="#22c55e" />
            </svg>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.66rem", color: "#94a3b8", marginTop: "4px" }}>
              <span>24H · 7D · 1M · 1Y</span>
              <span>MCap $86.4B</span>
            </div>
          </div>
          <div style={{ fontSize: "0.7rem", color: "#cbd5e1", lineHeight: 1.4 }}>
            <span style={{ color: "#60a5fa", fontWeight: 700 }}>CHAIN_UPGRADE • 91%</span> — Firedancer validator release drove SOL outperformance.
          </div>
        </div>
      </div>
    );
  }

  // Web App fallback animated preview
  return (
    <div
      style={{
        width: "100%",
        maxWidth: "620px",
        borderRadius: "10px",
        border: "1px solid rgba(255,255,255,0.14)",
        background: "#080c16",
        overflow: "hidden",
        boxShadow: "0 20px 55px rgba(0,0,0,0.65)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "9px 14px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          fontSize: "0.72rem",
          color: "#94a3b8",
          fontFamily: "ui-monospace, monospace",
        }}
      >
        <span>solvision-web.vercel.app</span>
        <span style={{ color: "#22c55e" }}>● 30 Assets Live</span>
      </div>
      <div style={{ padding: "14px", display: "grid", gap: "10px" }}>
        {[
          { sym: "SOL", mcap: "$86.4B", chg: "+6.84%", z: "+3.4σ", tag: "CHAIN_UPGRADE", up: true },
          { sym: "NVDAx", mcap: "$1.2B", chg: "-7.84%", z: "-3.1σ", tag: "NEWS_SHOCK", up: false },
          { sym: "ZEC", mcap: "$940M", chg: "+11.42%", z: "+3.9σ", tag: "NEWS_SHOCK", up: true },
          { sym: "PAXG", mcap: "$620M", chg: "+2.45%", z: "+2.7σ", tag: "MACRO_MILESTONE", up: true },
        ].map((row) => (
          <div
            key={row.sym}
            style={{
              display: "grid",
              gridTemplateColumns: "64px 70px 72px 58px 1fr",
              alignItems: "center",
              gap: "8px",
              padding: "8px 10px",
              borderRadius: "8px",
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.06)",
              fontSize: "0.75rem",
            }}
          >
            <strong style={{ color: "#fff" }}>{row.sym}</strong>
            <span style={{ color: "#94a3b8" }}>{row.mcap}</span>
            <span style={{ color: row.up ? "#22c55e" : "#ef4444", fontWeight: 700 }}>{row.chg}</span>
            <span style={{ fontFamily: "ui-monospace, monospace", color: "#e2e8f0" }}>{row.z}</span>
            <span
              style={{
                justifySelf: "end",
                fontSize: "0.66rem",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "999px",
                background: "rgba(59,130,246,0.18)",
                border: "1px solid rgba(96,165,250,0.4)",
                color: "#bfdbfe",
              }}
            >
              {row.tag}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductsClient() {
  const searchParams = useSearchParams();
  const [activeId, setActiveId] = useState<ProductId>("web");
  const [paused, setPaused] = useState(false);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const param = searchParams.get("product");
    if (param === "web" || param === "extension" || param === "api" || param === "mcp") {
      setActiveId(param);
    }
  }, [searchParams]);

  const product = PRODUCTS.find((p) => p.id === activeId) ?? PRODUCTS[0]!;
  const useVideo = !failedVideos[product.id];

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !useVideo) return;
    if (paused) {
      vid.pause();
    } else {
      void vid.play().catch(() => {});
    }
  }, [paused, activeId, useVideo]);

  return (
    <div id="products" style={{ display: "grid", gap: "24px", paddingBottom: "28px", scrollMarginTop: "88px" }}>
      {/* Reference-matched Section Header ("Selected work.") */}
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              fontSize: "0.8rem",
              color: "#94a3b8",
              marginBottom: "8px",
            }}
          >
            {"// solvision suite"}
          </div>
          <h1
            style={{
              fontSize: "clamp(2rem, 4vw, 3rem)",
              fontWeight: 400,
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
              color: "#f8fafc",
            }}
          >
            Selected{" "}
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontWeight: 400,
              }}
            >
              products.
            </span>
          </h1>
        </div>

        <div
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "0.78rem",
            color: "#94a3b8",
          }}
        >
          {"// one file per product"}
        </div>
      </section>

      {/* Main IDE-Style Tabbed Frame */}
      <section className={`products-ide-frame ${paused ? "products-paused" : ""}`}>
        {/* Top File Tabs */}
        <div className="products-tab-bar" role="tablist" aria-label="SolVision Products">
          {PRODUCTS.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`products-tab-btn ${isActive ? "active" : ""}`}
                onClick={() => setActiveId(item.id)}
              >
                {isActive && <span className="products-tab-dot" />}
                <span>{item.label}</span>
                <span className="products-tab-file">{item.fileName}</span>
              </button>
            );
          })}
        </div>

        {/* Two-Column Split: Left Editorial / CLI Motion + Right Preview Stage */}
        <div className="products-split">
          {/* LEFT PANE */}
          <div className="products-left-pane">
            <div style={{ display: "grid", gap: "18px" }}>
              {/* Line 1: comment */}
              <div className="products-line-row">
                <span className="products-line-num">1</span>
                <span
                  style={{
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                    fontSize: "0.78rem",
                    color: "#94a3b8",
                  }}
                >
                  {product.eyebrow}
                </span>
              </div>

              {/* Line 2: big headline */}
              <div className="products-line-row">
                <span className="products-line-num">2</span>
                <h2
                  style={{
                    fontSize: "clamp(1.35rem, 2.2vw, 1.85rem)",
                    fontWeight: 400,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.2,
                    color: "#f8fafc",
                  }}
                >
                  {product.headline}
                </h2>
              </div>

              {/* Line 3: markdown subtitle */}
              <div className="products-line-row">
                <span className="products-line-num">3</span>
                <div style={{ fontSize: "0.86rem", color: "#cbd5e1", fontWeight: 500 }}>
                  {product.subtitle}
                </div>
              </div>

              {/* Line 4: CLI Emulator for API & MCP, or concise overview for Web & Extension */}
              <div className="products-line-row">
                <span className="products-line-num">4</span>
                {product.cli ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <p style={{ fontSize: "0.84rem", color: "#94a3b8", lineHeight: 1.55 }}>
                      {product.description}
                    </p>
                    <AnimatedCliEmulator
                      shellTitle={product.cli.shellTitle}
                      copyCommand={product.cli.copyCommand}
                      steps={product.cli.steps}
                      paused={paused}
                    />
                  </div>
                ) : (
                  <p style={{ fontSize: "0.9rem", color: "#94a3b8", lineHeight: 1.65 }}>
                    {product.description}
                  </p>
                )}
              </div>

              {/* Line 5: type & stack metadata */}
              <div className="products-line-row">
                <span className="products-line-num">5</span>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "64px 1fr",
                    gap: "6px 12px",
                    fontSize: "0.8rem",
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                  }}
                >
                  <span style={{ color: "#64748b" }}>type</span>
                  <span style={{ color: "#e2e8f0", fontWeight: 600 }}>{product.typeLabel}</span>
                  <span style={{ color: "#64748b" }}>stack</span>
                  <span style={{ color: "#cbd5e1" }}>{product.stackLabel}</span>
                </div>
              </div>

              {/* Line 6: CTA Pill(s) */}
              <div className="products-line-row">
                <span className="products-line-num">6</span>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", paddingTop: "4px" }}>
                  {product.ctaExternal ? (
                    <a
                      href={product.ctaHref}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 18px",
                        borderRadius: "999px",
                        border: "1px solid rgba(255,255,255,0.22)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#ffffff",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                      }}
                    >
                      {product.ctaLabel} ↗
                    </a>
                  ) : (
                    <Link
                      href={product.ctaHref}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 18px",
                        borderRadius: "999px",
                        border: "1px solid rgba(255,255,255,0.22)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#ffffff",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                      }}
                    >
                      {product.ctaLabel} →
                    </Link>
                  )}

                  {product.secondaryLabel &&
                    product.secondaryHref &&
                    (product.secondaryHref.startsWith("http") ? (
                      <a
                        href={product.secondaryHref}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: "8px 16px",
                          borderRadius: "999px",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#cbd5e1",
                          fontSize: "0.82rem",
                          fontWeight: 500,
                        }}
                      >
                        {product.secondaryLabel}
                      </a>
                    ) : (
                      <Link
                        href={product.secondaryHref}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: "8px 16px",
                          borderRadius: "999px",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "#cbd5e1",
                          fontSize: "0.82rem",
                          fontWeight: 500,
                        }}
                      >
                        {product.secondaryLabel}
                      </Link>
                    ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANE: // preview + Video Player (with built-in animated fallback) + // pause */}
          <div className="products-right-pane">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                fontSize: "0.78rem",
                color: "#94a3b8",
              }}
            >
              <span>{"// preview"}</span>
              <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                {useVideo ? product.videoSrc : "live motion preview · ready for mp4"}
              </span>
            </div>

            <div className="products-preview-stage">
              {useVideo ? (
                <video
                  key={product.videoSrc}
                  ref={videoRef}
                  src={product.videoSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onError={() =>
                    setFailedVideos((prev) => ({ ...prev, [product.id]: true }))
                  }
                  style={{
                    width: "100%",
                    height: "100%",
                    maxHeight: "420px",
                    objectFit: "contain",
                    borderRadius: "8px",
                  }}
                />
              ) : (
                <AnimatedStageFallback productId={product.id} />
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                fontSize: "0.76rem",
                color: "#94a3b8",
              }}
            >
              <span style={{ fontSize: "0.7rem", color: "#64748b" }}>
                {!useVideo ? `Drop video at ${product.videoHint}` : "Video preview active"}
              </span>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#cbd5e1",
                  fontFamily: "inherit",
                  fontSize: "0.78rem",
                  cursor: "pointer",
                  padding: "2px 4px",
                }}
              >
                {paused ? "// play" : "// pause"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
