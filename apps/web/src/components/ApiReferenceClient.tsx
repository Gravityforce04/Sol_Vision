"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

const InkCliTerminal = dynamic(() => import("./InkCliTerminal"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: "360px",
        borderRadius: "10px",
        border: "1px solid rgba(255,255,255,0.12)",
        background: "#07090f",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "ui-monospace, monospace",
        fontSize: "0.8rem",
        color: "#94a3b8",
      }}
    >
      Initializing ink-web terminal...
    </div>
  ),
});

const LIVE_API_BASE = "https://sol-vision.onrender.com";

type SectionMode = "api" | "mcp";

interface ParamDef {
  name: string;
  label: string;
  location: "path" | "query" | "mcp_arg";
  type: "string" | "enum" | "number";
  required?: boolean;
  defaultValue: string;
  options?: string[];
  description: string;
  placeholder?: string;
}

interface EndpointSpec {
  id: string;
  section: SectionMode;
  method: "GET" | "MCP";
  title: string;
  pathOrTool: string;
  summary: string;
  description: string;
  params: ParamDef[];
  buildUrl: (base: string, vals: Record<string, string>) => string;
  buildMcpPayload?: (vals: Record<string, string>) => Record<string, unknown>;
}

const ASSETS_ENUM = [
  "solana",
  "bitcoin",
  "ethereum",
  "jupiter-exchange-solana",
  "jito-governance-token",
  "zcash",
  "pax-gold",
  "nvdax",
  "tslax",
  "spyx",
  "bonk",
  "sui",
];

const ENDPOINTS: EndpointSpec[] = [
  // ===================== PART 1: REST API =====================
  {
    id: "api-screener",
    section: "api",
    method: "GET",
    title: "Coins & Volatility Screener",
    pathOrTool: "/api/v1/screener",
    summary: "30-asset universe with Market Cap, 1h/24h/7d %, Z-scores & top catalysts.",
    description:
      "Returns the curated SolVision watchlist enriched with live CoinGecko Pro market snapshots (price, market cap, 24h volume, 1h/24h/7d returns) and the latest deduplicated catalyst attribution per asset.",
    params: [
      {
        name: "category",
        label: "category",
        location: "query",
        type: "enum",
        defaultValue: "",
        options: ["", "solana_token", "major_crypto", "tokenized_rwa"],
        description: "Filter by asset class. Leave blank for all 30 assets.",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/screener${v.category ? `?category=${encodeURIComponent(v.category)}` : ""}`,
  },
  {
    id: "api-volatility",
    section: "api",
    method: "GET",
    title: "Asset Volatility & OHLCV",
    pathOrTool: "/api/v1/screener/{assetId}/volatility",
    summary: "OHLCV candles, rolling Z-score stats & attributed shocks for any timeframe.",
    description:
      "Fetches historical OHLCV candles from CoinGecko Pro alongside SolVision Layer A rolling volatility stats and deduplicated Layer C catalyst attributions.",
    params: [
      {
        name: "assetId",
        label: "assetId",
        location: "path",
        type: "enum",
        required: true,
        defaultValue: "solana",
        options: ASSETS_ENUM,
        description: "CoinGecko / SolVision asset slug (e.g. solana, bitcoin, nvdax, zcash).",
      },
      {
        name: "window",
        label: "window",
        location: "query",
        type: "enum",
        defaultValue: "24h",
        options: ["1h", "4h", "24h", "7d", "1m", "3m", "1y", "max"],
        description: "Chart & rolling volatility lookback horizon.",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/screener/${encodeURIComponent(v.assetId || "solana")}/volatility?window=${encodeURIComponent(v.window || "24h")}`,
  },
  {
    id: "api-analyze-solana",
    section: "api",
    method: "GET",
    title: "Long-Tail Solana Mint Analysis",
    pathOrTool: "/api/v1/analyze/solana/{mint}",
    summary: "On-demand 10m SWR volatility + catalyst scan for ANY Solana SPL mint address.",
    description:
      "Queries CoinGecko Onchain API for any arbitrary Solana SPL mint address (beyond the 30 curated assets), computes rolling 1h Z-scores and enriched per-candle derived metrics, and invokes Gemini only when |Z| > 2.5 (strict 10 RPM per-IP limit).",
    params: [
      {
        name: "mint",
        label: "mint",
        location: "path",
        type: "string",
        required: true,
        defaultValue: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
        placeholder: "Base58 Solana SPL mint address...",
        description: "Any valid Solana SPL mint address (e.g. JUP, BONK, WIF, or new long-tail tokens).",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/analyze/solana/${encodeURIComponent((v.mint || "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN").trim())}`,
  },
  {
    id: "api-news",
    section: "api",
    method: "GET",
    title: "News & Token Impact Hub",
    pathOrTool: "/api/v1/news/impact",
    summary: "Deduplicated macro, quantum, upgrade, whale & upcoming news with impacted prices.",
    description:
      "Aggregates CoinGecko News, macro RSS, GitHub releases, Helius epoch/whale signals, and upcoming milestones, deduplicates overlapping stories, and maps each story to live token price moves.",
    params: [
      {
        name: "category",
        label: "category",
        location: "query",
        type: "enum",
        defaultValue: "",
        options: [
          "",
          "NEWS_SHOCK",
          "CHAIN_UPGRADE",
          "UNSTAKE_PRESSURE",
          "WHALE_EXIT",
          "MACRO_MILESTONE",
        ],
        description: "Optional catalyst category filter.",
      },
      {
        name: "theme",
        label: "theme",
        location: "query",
        type: "enum",
        defaultValue: "",
        options: [
          "",
          "quantum_cryptography",
          "macro_rates",
          "ai_equities_tech",
          "defi_liquidity_tvl",
          "solana_ecosystem",
          "regulatory_etf",
        ],
        description: "Optional narrative theme filter.",
      },
    ],
    buildUrl: (base, v) => {
      const q = new URLSearchParams();
      if (v.category) q.set("category", v.category);
      if (v.theme) q.set("theme", v.theme);
      const qs = q.toString();
      return `${base}/api/v1/news/impact${qs ? `?${qs}` : ""}`;
    },
  },
  {
    id: "api-dna",
    section: "api",
    method: "GET",
    title: "90-Day Volatility DNA",
    pathOrTool: "/api/v1/attributions/{assetId}/dna",
    summary: "Historical attribution fingerprint of an asset's >5% (>3.5% RWA) moves.",
    description:
      "Aggregates the last N days of significant price shocks to compute what percentage of an asset's volatility is driven by News Shocks, Chain Upgrades, Unstakes, Whales, or Market Beta.",
    params: [
      {
        name: "assetId",
        label: "assetId",
        location: "path",
        type: "enum",
        required: true,
        defaultValue: "solana",
        options: ASSETS_ENUM,
        description: "Target asset ID.",
      },
      {
        name: "days",
        label: "days",
        location: "query",
        type: "number",
        defaultValue: "90",
        description: "Historical lookback window in days (default 90).",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/attributions/${encodeURIComponent(v.assetId || "solana")}/dna?days=${encodeURIComponent(v.days || "90")}`,
  },
  {
    id: "api-radar",
    section: "api",
    method: "GET",
    title: "72h Upcoming Risk Radar",
    pathOrTool: "/api/v1/radar/upcoming",
    summary: "Scheduled Solana validator upgrades, token unlocks & macro milestones.",
    description:
      "Lists upcoming events within the forward risk window sorted by hours until trigger, enriched with affected assets and impact severity.",
    params: [],
    buildUrl: (base) => `${base}/api/v1/radar/upcoming`,
  },
  {
    id: "api-wallet",
    section: "api",
    method: "GET",
    title: "Solana Wallet Exposure",
    pathOrTool: "/api/v1/solana/portfolio/{address}",
    summary: "Helius RPC SPL balance scan mapped to CoinGecko prices & active catalysts.",
    description:
      "Inspects any Solana mainnet Base58 wallet via Helius RPC, values matched SPL holdings with CoinGecko Pro spot prices, and flags active volatility anomalies or 72h risks.",
    params: [
      {
        name: "address",
        label: "address",
        location: "path",
        type: "string",
        required: true,
        defaultValue: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
        placeholder: "Solana Base58 public key...",
        description: "Solana mainnet wallet address (Base58).",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/solana/portfolio/${encodeURIComponent((v.address || "").trim())}`,
  },
  {
    id: "api-health",
    section: "api",
    method: "GET",
    title: "Service Health & Telemetry",
    pathOrTool: "/health",
    summary: "Live API uptime, CoinGecko key status, snapshot count & last sync timestamp.",
    description:
      "Lightweight telemetry endpoint for uptime checks and verifying live Render database hydration.",
    params: [],
    buildUrl: (base) => `${base}/health`,
  },

  // ===================== PART 2: MCP SERVER =====================
  {
    id: "mcp-why-moving",
    section: "mcp",
    method: "MCP",
    title: "why_is_asset_moving",
    pathOrTool: "why_is_asset_moving",
    summary: "Explain why a Solana token, major crypto, or tokenized RWA is moving right now.",
    description:
      "MCP tool invoked by AI agents (Claude Desktop, Cursor, custom agents) to retrieve grounded Z-score volatility, CoinGecko price action, and the primary catalyst attribution with source citations.",
    params: [
      {
        name: "assetId",
        label: "assetId / symbol",
        location: "mcp_arg",
        type: "enum",
        required: true,
        defaultValue: "solana",
        options: ASSETS_ENUM,
        description: "Asset slug or ticker to analyze.",
      },
      {
        name: "window",
        label: "window",
        location: "mcp_arg",
        type: "enum",
        defaultValue: "24h",
        options: ["1h", "4h", "24h", "7d", "1m"],
        description: "Timeframe window for the movement check.",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/screener/${encodeURIComponent(v.assetId || "solana")}/volatility?window=${encodeURIComponent(v.window || "24h")}`,
    buildMcpPayload: (v) => ({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "why_is_asset_moving",
        arguments: { assetId: v.assetId || "solana", window: v.window || "24h" },
      },
    }),
  },
  {
    id: "mcp-dna",
    section: "mcp",
    method: "MCP",
    title: "get_volatility_dna",
    pathOrTool: "get_volatility_dna",
    summary: "Retrieve an asset's 90-day Volatility DNA breakdown for agent reasoning.",
    description:
      "Returns the historical catalyst distribution for an asset's >5% (>3.5% RWA) daily shocks so an LLM agent can distinguish macro-beta assets from upgrade/news-driven movers.",
    params: [
      {
        name: "assetId",
        label: "assetId",
        location: "mcp_arg",
        type: "enum",
        required: true,
        defaultValue: "nvdax",
        options: ASSETS_ENUM,
        description: "Asset slug (e.g. solana, nvdax, zcash, bitcoin).",
      },
      {
        name: "days",
        label: "days",
        location: "mcp_arg",
        type: "number",
        defaultValue: "90",
        description: "Lookback days.",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/attributions/${encodeURIComponent(v.assetId || "nvdax")}/dna?days=${encodeURIComponent(v.days || "90")}`,
    buildMcpPayload: (v) => ({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "get_volatility_dna",
        arguments: { assetId: v.assetId || "nvdax", days: Number(v.days || 90) },
      },
    }),
  },
  {
    id: "mcp-risks",
    section: "mcp",
    method: "MCP",
    title: "get_upcoming_risks",
    pathOrTool: "get_upcoming_risks",
    summary: "Fetch scheduled 72h chain upgrades, unlocks & macro events for agent planning.",
    description:
      "Exposes SolVision's forward 72-hour Risk Radar so autonomous portfolio agents can hedge before protocol upgrades, FOMC prints, or major token unlocks.",
    params: [],
    buildUrl: (base) => `${base}/api/v1/radar/upcoming`,
    buildMcpPayload: () => ({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "get_upcoming_risks",
        arguments: {},
      },
    }),
  },
  {
    id: "mcp-wallet",
    section: "mcp",
    method: "MCP",
    title: "scan_solana_wallet",
    pathOrTool: "scan_solana_wallet",
    summary: "Audit any Solana wallet's SPL balances against live volatility alerts via Helius.",
    description:
      "Allows an AI agent to scan a user's Solana public address via Helius RPC and summarize which held tokens have active catalyst shocks or upcoming 72h risks.",
    params: [
      {
        name: "address",
        label: "address",
        location: "mcp_arg",
        type: "string",
        required: true,
        defaultValue: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
        placeholder: "Solana Base58 public key...",
        description: "Solana mainnet Base58 address.",
      },
    ],
    buildUrl: (base, v) =>
      `${base}/api/v1/solana/portfolio/${encodeURIComponent((v.address || "").trim())}`,
    buildMcpPayload: (v) => ({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "scan_solana_wallet",
        arguments: { address: (v.address || "").trim() },
      },
    }),
  },
];

const MCP_PRESET_PROMPTS = [
  { label: "Why is SOL moving?", prompt: "Why is SOL moving in the last 24h?" },
  { label: "NVDAx 90d DNA", prompt: "Show 90-day Volatility DNA for NVDAx" },
  { label: "Upcoming 72h risks", prompt: "What upgrades or unlocks are coming in 72h?" },
  { label: "Quantum news impact", prompt: "Why is ZEC moving on quantum news?" },
];

function parseNaturalMcpPrompt(prompt: string): {
  endpointId: string;
  values: Record<string, string>;
} {
  const lower = prompt.toLowerCase();
  const base58Match = prompt.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/);
  if (base58Match || lower.includes("wallet") || lower.includes("portfolio")) {
    return {
      endpointId: "mcp-wallet",
      values: {
        address: base58Match?.[0] ?? "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
      },
    };
  }

  const assetHints: Array<[string, string]> = [
    ["nvdax", "nvdax"],
    ["nvidia", "nvdax"],
    ["tslax", "tslax"],
    ["tesla", "tslax"],
    ["spyx", "spyx"],
    ["paxg", "pax-gold"],
    ["gold", "pax-gold"],
    ["zec", "zcash"],
    ["zcash", "zcash"],
    ["btc", "bitcoin"],
    ["bitcoin", "bitcoin"],
    ["eth", "ethereum"],
    ["jup", "jupiter-exchange-solana"],
    ["jto", "jito-governance-token"],
    ["bonk", "bonk"],
    ["sui", "sui"],
    ["sol", "solana"],
  ];

  let matchedAsset = "solana";
  for (const [needle, slug] of assetHints) {
    if (lower.includes(needle)) {
      matchedAsset = slug;
      break;
    }
  }

  if (lower.includes("dna") || lower.includes("90") || lower.includes("history")) {
    return { endpointId: "mcp-dna", values: { assetId: matchedAsset, days: "90" } };
  }

  if (lower.includes("upcoming") || lower.includes("72h") || lower.includes("unlock") || lower.includes("radar")) {
    return { endpointId: "mcp-risks", values: {} };
  }

  const window = lower.includes("7d")
    ? "7d"
    : lower.includes("1h")
      ? "1h"
      : lower.includes("1m")
        ? "1m"
        : "24h";
  return { endpointId: "mcp-why-moving", values: { assetId: matchedAsset, window } };
}

export function ApiReferenceClient() {
  const searchParams = useSearchParams();
  const initialMode: SectionMode =
    searchParams.get("mode") === "mcp" ? "mcp" : "api";

  const [section, setSection] = useState<SectionMode>(initialMode);
  const [selectedId, setSelectedId] = useState<string>(
    initialMode === "mcp" ? "mcp-why-moving" : "api-screener",
  );
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [mcpPrompt, setMcpPrompt] = useState("Why is SOL moving in the last 24h?");
  const [codeLang, setCodeLang] = useState<"curl" | "js" | "mcp">("curl");
  const [outputView, setOutputView] = useState<"ink" | "json">("ink");
  const [loading, setLoading] = useState(false);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rawJson, setRawJson] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);

  const apiEndpoints = useMemo(() => ENDPOINTS.filter((e) => e.section === "api"), []);
  const mcpEndpoints = useMemo(() => ENDPOINTS.filter((e) => e.section === "mcp"), []);

  const current =
    ENDPOINTS.find((e) => e.id === selectedId) ??
    (section === "mcp" ? mcpEndpoints[0]! : apiEndpoints[0]!);

  // Initialize default param values whenever endpoint changes
  useEffect(() => {
    const defaults: Record<string, string> = {};
    for (const p of current.params) {
      defaults[p.name] = p.defaultValue;
    }
    setParamValues(defaults);
    setCodeLang(current.section === "mcp" ? "mcp" : "curl");
    setError(null);
  }, [current]);

  const resolvedUrl = useMemo(
    () => current.buildUrl(LIVE_API_BASE, paramValues),
    [current, paramValues],
  );

  const codeSnippet = useMemo(() => {
    if (codeLang === "mcp" && current.buildMcpPayload) {
      return JSON.stringify(current.buildMcpPayload(paramValues), null, 2);
    }
    if (codeLang === "js") {
      return `const res = await fetch("${resolvedUrl}");\nconst data = await res.json();\nconsole.log(data);`;
    }
    return `curl -s "${resolvedUrl}" \\ \n  -H "Accept: application/json"`;
  }, [codeLang, current, paramValues, resolvedUrl]);

  const terminalCommand = useMemo(() => {
    if (current.section === "mcp" && current.buildMcpPayload) {
      const args = (current.buildMcpPayload(paramValues).params as { arguments?: unknown })
        ?.arguments;
      return `tools/call ${current.pathOrTool}(${JSON.stringify(args ?? {})})`;
    }
    return `curl -s "${resolvedUrl}"`;
  }, [current, paramValues, resolvedUrl]);

  const runLiveRequest = useCallback(
    async (overrideSpec?: EndpointSpec, overrideVals?: Record<string, string>) => {
      const targetSpec = overrideSpec ?? current;
      const targetVals = overrideVals ?? paramValues;
      const url = targetSpec.buildUrl(LIVE_API_BASE, targetVals);

      setLoading(true);
      setError(null);
      const started = performance.now();

      try {
        const res = await fetch(url, { cache: "no-store" });
        const elapsed = Math.round(performance.now() - started);
        setStatusCode(res.status);
        setLatencyMs(elapsed);

        const text = await res.text();
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          // Leave as plain text
        }

        if (!res.ok) {
          setError(`HTTP ${res.status}: ${text.slice(0, 140)}`);
          setRawJson(typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2));
          return;
        }

        const formatted =
          targetSpec.section === "mcp"
            ? JSON.stringify(
                {
                  jsonrpc: "2.0",
                  tool: targetSpec.pathOrTool,
                  liveSource: url,
                  result: parsed,
                },
                null,
                2,
              )
            : JSON.stringify(parsed, null, 2);

        setRawJson(formatted);
      } catch (err) {
        setStatusCode(null);
        setLatencyMs(Math.round(performance.now() - started));
        setError(err instanceof Error ? err.message : "Network request failed");
        setRawJson("");
      } finally {
        setLoading(false);
      }
    },
    [current, paramValues],
  );

  const handleRunNaturalPrompt = () => {
    const parsed = parseNaturalMcpPrompt(mcpPrompt);
    const matched = ENDPOINTS.find((e) => e.id === parsed.endpointId);
    if (!matched) return;
    setSection("mcp");
    setSelectedId(matched.id);
    setParamValues(parsed.values);
    void runLiveRequest(matched, parsed.values);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeSnippet);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const outputLines = useMemo(
    () => (rawJson ? rawJson.split("\n") : []),
    [rawJson],
  );

  return (
    <div style={{ display: "grid", gap: "20px", paddingBottom: "36px" }}>
      {/* Page Header & 2-Part Mode Switcher */}
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "14px",
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
              fontSize: "0.78rem",
              color: "#60a5fa",
              marginBottom: "6px",
            }}
          >
            {"// interactive reference · live endpoint https://sol-vision.onrender.com"}
          </div>
          <h1 style={{ fontSize: "clamp(1.65rem, 3vw, 2.3rem)", fontWeight: 700, color: "#fff" }}>
            SolVision API &amp; MCP Reference
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.9rem", maxWidth: "780px", marginTop: "4px" }}>
            Test live CoinGecko-powered volatility endpoints and Model Context Protocol (MCP)
            agent prompts directly in the browser. All endpoints return{" "}
            <strong>derived volatility analytics</strong> (<code>z_score</code>,{" "}
            <code>realized_vol</code>, <code>beta_residual</code>, <code>is_anomaly</code>,{" "}
            <code>attributed_catalyst_id</code>) with header{" "}
            <code>X-Data-Source: Derived analytics powered by CoinGecko API</code>. Attribution
            confidence scores (0–100) are calculated deterministically (Source Tier 35 + Timing 25 +
            Signal 25 + Precision 15 + Corroboration +10 − Penalties), with automated{" "}
            <code>RWA_WEEKEND_DEPEG</code> session guards for tokenized US equities &amp; gold.
          </p>
        </div>

        {/* 2-Part Switcher: REST API vs MCP Server */}
        <div
          style={{
            display: "inline-flex",
            padding: "4px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.14)",
            background: "rgba(11, 16, 28, 0.9)",
            gap: "4px",
          }}
        >
          <button
            type="button"
            className={`btn ${section === "api" ? "btn-primary" : ""}`}
            style={{ border: "none", fontSize: "0.82rem" }}
            onClick={() => {
              setSection("api");
              setSelectedId("api-screener");
            }}
          >
            Part 1 · REST API ({apiEndpoints.length})
          </button>
          <button
            type="button"
            className={`btn ${section === "mcp" ? "btn-primary" : ""}`}
            style={{ border: "none", fontSize: "0.82rem" }}
            onClick={() => {
              setSection("mcp");
              setSelectedId("mcp-why-moving");
            }}
          >
            Part 2 · MCP Server ({mcpEndpoints.length})
          </button>
        </div>
      </section>

      {/* Optional MCP Natural-Language Prompt Runner when in Part 2 */}
      {section === "mcp" && (
        <section
          className="panel"
          style={{
            display: "grid",
            gap: "10px",
            border: "1px solid rgba(249, 115, 22, 0.35)",
            background: "rgba(15, 19, 30, 0.9)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <strong style={{ fontSize: "0.9rem", color: "#fff" }}>
              Natural-Language MCP Agent Prompt Playground
            </strong>
            <span
              style={{
                fontFamily: "ui-monospace, monospace",
                fontSize: "0.72rem",
                color: "#fdba74",
              }}
            >
              Auto-routes your prompt → @cvae/mcp-server tool → live Render API
            </span>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <input
              type="text"
              value={mcpPrompt}
              onChange={(e) => setMcpPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRunNaturalPrompt();
              }}
              placeholder="Ask e.g. 'Why is SOL moving?' or 'Show 90-day DNA for NVDAx'"
              style={{
                flex: 1,
                minWidth: "240px",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid var(--border-strong)",
                background: "#070b14",
                color: "#ffffff",
                fontSize: "0.86rem",
              }}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRunNaturalPrompt}
              disabled={loading}
            >
              {loading ? "Running MCP..." : "Run MCP Prompt →"}
            </button>
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {MCP_PRESET_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="btn"
                style={{ fontSize: "0.74rem", padding: "4px 10px", borderRadius: "999px" }}
                onClick={() => {
                  setMcpPrompt(preset.prompt);
                  const parsed = parseNaturalMcpPrompt(preset.prompt);
                  const matched = ENDPOINTS.find((e) => e.id === parsed.endpointId);
                  if (matched) {
                    setSelectedId(matched.id);
                    setParamValues(parsed.values);
                    void runLiveRequest(matched, parsed.values);
                  }
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* CoinGecko Docs-Style 3-Column Interactive Reference */}
      <section className="api-ref-layout">
        {/* COL 1: Endpoint / Tool Sidebar */}
        <aside className="panel" style={{ padding: "14px", display: "grid", gap: "16px", alignContent: "start" }}>
          <div>
            <div
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: "#94a3b8",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: "8px",
              }}
            >
              Part 1 · REST API
            </div>
            <div style={{ display: "grid", gap: "4px" }}>
              {apiEndpoints.map((ep) => {
                const active = ep.id === current.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => {
                      setSection("api");
                      setSelectedId(ep.id);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      textAlign: "left",
                      padding: "7px 9px",
                      borderRadius: "8px",
                      border: active
                        ? "1px solid rgba(96, 165, 250, 0.55)"
                        : "1px solid transparent",
                      background: active ? "rgba(59, 130, 246, 0.16)" : "transparent",
                      color: active ? "#ffffff" : "#cbd5e1",
                      fontSize: "0.8rem",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.65rem",
                        fontWeight: 800,
                        padding: "1px 5px",
                        borderRadius: "4px",
                        background: "rgba(34, 197, 94, 0.18)",
                        color: "#4ade80",
                        fontFamily: "ui-monospace, monospace",
                      }}
                    >
                      GET
                    </span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {ep.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
            <div
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: "#fdba74",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: "8px",
              }}
            >
              Part 2 · MCP Tools
            </div>
            <div style={{ display: "grid", gap: "4px" }}>
              {mcpEndpoints.map((ep) => {
                const active = ep.id === current.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => {
                      setSection("mcp");
                      setSelectedId(ep.id);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      textAlign: "left",
                      padding: "7px 9px",
                      borderRadius: "8px",
                      border: active
                        ? "1px solid rgba(249, 115, 22, 0.55)"
                        : "1px solid transparent",
                      background: active ? "rgba(249, 115, 22, 0.16)" : "transparent",
                      color: active ? "#ffffff" : "#cbd5e1",
                      fontSize: "0.8rem",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.65rem",
                        fontWeight: 800,
                        padding: "1px 5px",
                        borderRadius: "4px",
                        background: "rgba(249, 115, 22, 0.2)",
                        color: "#fdba74",
                        fontFamily: "ui-monospace, monospace",
                      }}
                    >
                      MCP
                    </span>
                    <span
                      style={{
                        fontFamily: "ui-monospace, monospace",
                        fontSize: "0.75rem",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {ep.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* COL 2: Endpoint Spec & Interactive Parameters Form */}
        <div className="panel" style={{ display: "grid", gap: "18px", alignContent: "start" }}>
          <div style={{ display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  padding: "3px 8px",
                  borderRadius: "6px",
                  background:
                    current.method === "GET"
                      ? "rgba(34, 197, 94, 0.18)"
                      : "rgba(249, 115, 22, 0.2)",
                  color: current.method === "GET" ? "#4ade80" : "#fdba74",
                  fontFamily: "ui-monospace, monospace",
                }}
              >
                {current.method}
              </span>
              <code
                style={{
                  fontSize: "0.82rem",
                  color: "#e2e8f0",
                  background: "rgba(255,255,255,0.05)",
                  padding: "4px 9px",
                  borderRadius: "6px",
                  wordBreak: "break-all",
                }}
              >
                {current.section === "api"
                  ? `${LIVE_API_BASE}${current.pathOrTool}`
                  : `stdio://@cvae/mcp-server → ${current.pathOrTool}()`}
              </code>
            </div>

            <h2 style={{ fontSize: "1.3rem", fontWeight: 700, color: "#fff" }}>{current.title}</h2>
            <p style={{ fontSize: "0.86rem", color: "#94a3b8", lineHeight: 1.6 }}>
              {current.description}
            </p>
          </div>

          {/* Parameters Form (CoinGecko Reference style) */}
          <div style={{ display: "grid", gap: "12px" }}>
            <div
              style={{
                fontSize: "0.76rem",
                fontWeight: 700,
                color: "#cbd5e1",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                borderBottom: "1px solid var(--border)",
                paddingBottom: "6px",
              }}
            >
              {current.section === "mcp" ? "MCP Tool Arguments" : "Query & Path Parameters"}
            </div>

            {current.params.length === 0 ? (
              <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>
                No parameters required — click <strong>Try It!</strong> to execute live.
              </div>
            ) : (
              current.params.map((p) => (
                <div
                  key={p.name}
                  style={{
                    display: "grid",
                    gap: "6px",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "rgba(255,255,255,0.02)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                      <code style={{ color: "#ffffff", fontWeight: 700, fontSize: "0.84rem" }}>
                        {p.label}
                      </code>
                      <span
                        style={{
                          fontSize: "0.68rem",
                          color: "#94a3b8",
                          fontFamily: "ui-monospace, monospace",
                        }}
                      >
                        {p.type} · {p.location}
                      </span>
                    </div>
                    {p.required && (
                      <span style={{ fontSize: "0.68rem", color: "#f87171", fontWeight: 700 }}>
                        required
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>{p.description}</div>

                  {p.type === "enum" && p.options ? (
                    <select
                      value={paramValues[p.name] ?? p.defaultValue}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                      }
                      style={{
                        padding: "7px 10px",
                        borderRadius: "7px",
                        border: "1px solid var(--border-strong)",
                        background: "#070b14",
                        color: "#ffffff",
                        fontSize: "0.84rem",
                      }}
                    >
                      {p.options.map((opt) => (
                        <option key={opt || "all"} value={opt}>
                          {opt || "(all — no filter)"}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={p.type === "number" ? "number" : "text"}
                      value={paramValues[p.name] ?? p.defaultValue}
                      placeholder={p.placeholder}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                      }
                      style={{
                        padding: "7px 10px",
                        borderRadius: "7px",
                        border: "1px solid var(--border-strong)",
                        background: "#070b14",
                        color: "#ffffff",
                        fontSize: "0.84rem",
                      }}
                    />
                  )}
                </div>
              ))
            )}
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void runLiveRequest()}
              disabled={loading}
              style={{ padding: "10px 20px", fontSize: "0.88rem" }}
            >
              {loading ? "Executing..." : "Try It! (Live Request)"}
            </button>
            <span style={{ fontSize: "0.76rem", color: "#94a3b8" }}>
              Rate limited safely (90 RPM/IP · read-only endpoints)
            </span>
          </div>
        </div>

        {/* COL 3: Request Code Snippet + Live ink-web Terminal Console */}
        <div style={{ display: "grid", gap: "14px", alignContent: "start" }}>
          {/* Code Snippet Card */}
          <div className="panel" style={{ padding: "14px", display: "grid", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <div style={{ display: "flex", gap: "6px" }}>
                {(["curl", "js", ...(current.section === "mcp" ? ["mcp"] : [])] as const).map(
                  (lang) => (
                    <button
                      key={lang}
                      type="button"
                      className={`btn ${codeLang === lang ? "btn-primary" : ""}`}
                      style={{ padding: "4px 9px", fontSize: "0.74rem" }}
                      onClick={() => setCodeLang(lang as "curl" | "js" | "mcp")}
                    >
                      {lang === "curl" ? "cURL" : lang === "js" ? "JavaScript" : "MCP JSON-RPC"}
                    </button>
                  ),
                )}
              </div>
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 9px", fontSize: "0.74rem" }}
                onClick={() => void handleCopyCode()}
              >
                {copiedCode ? "Copied" : "Copy"}
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: "11px 12px",
                borderRadius: "8px",
                background: "#07090f",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "#cbd5e1",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                fontSize: "0.76rem",
                lineHeight: 1.5,
                overflowX: "auto",
                whiteSpace: "pre-wrap",
                wordBreak: "break-all",
              }}
            >
              {codeSnippet}
            </pre>
          </div>

          {/* Live Response Console: ink-web Terminal + Raw JSON Toggle */}
          <div className="panel" style={{ padding: "14px", display: "grid", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <strong style={{ fontSize: "0.84rem", color: "#fff" }}>
                Live Response Console
              </strong>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className={`btn ${outputView === "ink" ? "btn-primary" : ""}`}
                  style={{ padding: "3px 9px", fontSize: "0.72rem" }}
                  onClick={() => setOutputView("ink")}
                >
                  Result
                </button>
                <button
                  type="button"
                  className={`btn ${outputView === "json" ? "btn-primary" : ""}`}
                  style={{ padding: "3px 9px", fontSize: "0.72rem" }}
                  onClick={() => setOutputView("json")}
                >
                  Raw JSON
                </button>
              </div>
            </div>

            {outputView === "ink" ? (
              <InkCliTerminal
                mode={current.section}
                command={terminalCommand}
                loading={loading}
                statusCode={statusCode}
                latencyMs={latencyMs}
                error={error}
                outputLines={outputLines}
              />
            ) : (
              <pre
                style={{
                  margin: 0,
                  padding: "12px",
                  minHeight: "340px",
                  maxHeight: "420px",
                  overflow: "auto",
                  borderRadius: "10px",
                  background: "#07090f",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: error ? "#fca5a5" : "#86efac",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                  fontSize: "0.75rem",
                  lineHeight: 1.5,
                }}
              >
                {error
                  ? error
                  : rawJson || '// Click "Try It!" to inspect the full JSON response from https://sol-vision.onrender.com'}
              </pre>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
