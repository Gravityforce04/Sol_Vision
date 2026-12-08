"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type {
  CrossAssetDecouplingEvent,
  SolanaPortfolioScanResult,
} from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import {
  fetchApi,
  formatPct,
  formatUsd,
  type DecouplingRadarResponse,
  type ScreenerAssetRow,
  type ScreenerResponse,
} from "../lib/api-client";

type TabKey = "all" | "solana_token" | "major_crypto" | "tokenized_rwa" | "wallet";

type SortColumn = "mcap" | "change1h" | "change24h" | "change7d" | "zscore";
type SortDir = "desc" | "asc";

interface PhantomProvider {
  isPhantom?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
}

declare global {
  interface Window {
    solana?: PhantomProvider;
    solflare?: PhantomProvider;
  }
}

function ZScorePill({ z }: { z?: number }) {
  if (z === undefined) {
    return <span style={{ color: "var(--muted)" }}>Calm</span>;
  }
  const abs = Math.abs(z);
  const color =
    abs >= 4 ? "#ef4444" : abs >= 2.5 ? (z > 0 ? "#22c55e" : "#f97316") : "#64748b";
  return (
    <span
      className="pill tabular"
      style={{
        background: `${color}22`,
        border: `1px solid ${color}66`,
        color: "#f8fafc",
      }}
    >
      {z > 0 ? "+" : ""}
      {z.toFixed(2)}σ
    </span>
  );
}

export function ScreenerClient() {
  const [tab, setTab] = useState<TabKey>("all");
  const [sortCol, setSortCol] = useState<SortColumn>("zscore");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [search, setSearch] = useState("");

  const handleHeaderSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
  };
  const [assets, setAssets] = useState<ScreenerAssetRow[]>([]);
  const [decouplings, setDecouplings] = useState<CrossAssetDecouplingEvent[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Solana Wallet Scanner state
  const [walletInput, setWalletInput] = useState("");
  const [walletScanning, setWalletScanning] = useState(false);
  const [walletResult, setWalletResult] = useState<SolanaPortfolioScanResult | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [screenerRes, decRes] = await Promise.all([
        fetchApi<ScreenerResponse>("/api/v1/screener"),
        fetchApi<DecouplingRadarResponse>("/api/v1/attributions/decoupling/radar").catch(
          () => ({ attribution: "", count: 0, decouplingEvents: [] }),
        ),
      ]);
      setAssets(screenerRes.assets);
      setLastSyncedAt(screenerRes.lastSyncedAt);
      setDecouplings(decRes.decouplingEvents);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Cannot reach API on localhost:4000. Start `npm run dev:api`.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSyncNow = async () => {
    setSyncing(true);
    setError(null);
    try {
      await fetchApi("/api/v1/screener/sync?window=1h", { method: "POST" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const scanWallet = async (address: string) => {
    const trimmed = address.trim();
    if (!trimmed) return;
    setWalletScanning(true);
    setWalletError(null);
    try {
      const res = await fetchApi<SolanaPortfolioScanResult>(
        `/api/v1/solana/portfolio/${encodeURIComponent(trimmed)}`,
      );
      setWalletResult(res);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Failed to scan Solana wallet",
      );
      setWalletResult(null);
    } finally {
      setWalletScanning(false);
    }
  };

  const handleConnectBrowserWallet = async () => {
    const provider = window.solana ?? window.solflare;
    if (!provider) {
      setWalletError(
        "No Phantom or Solflare browser extension detected — paste any Solana public address below to scan.",
      );
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey = resp.publicKey.toString();
      setWalletInput(pubkey);
      await scanWallet(pubkey);
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Wallet connection rejected",
      );
    }
  };

  const activeAnomalyCount = useMemo(
    () => assets.filter((a) => a.latestAttribution !== null).length,
    [assets],
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const getSortVal = (row: ScreenerAssetRow): number | null => {
      switch (sortCol) {
        case "mcap":
          return row.market?.marketCapUsd ?? null;
        case "change1h":
          return row.market?.change1hPct ?? null;
        case "change24h":
          return row.market?.change24hPct ?? null;
        case "change7d":
          return row.market?.change7dPct ?? null;
        case "zscore":
          return row.latestAttribution
            ? Math.abs(row.latestAttribution.anomaly.zScore)
            : null;
      }
    };

    return assets
      .filter((a) => {
        if (tab !== "all" && tab !== "wallet" && a.category !== tab) return false;
        if (!q) return true;
        return (
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.sector.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const av = getSortVal(a);
        const bv = getSortVal(b);
        // Always push null / missing values to the bottom
        if (av === null && bv === null) {
          return (b.market?.volume24hUsd ?? 0) - (a.market?.volume24hUsd ?? 0);
        }
        if (av === null) return 1;
        if (bv === null) return -1;
        return sortDir === "desc" ? bv - av : av - bv;
      });
  }, [assets, tab, search, sortCol, sortDir]);

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Header & Action Bar */}
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.7rem", fontWeight: 700, marginBottom: "6px" }}>
            Live Volatility Attribution Screener
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", maxWidth: "740px" }}>
            Quantitative anomaly detection (|Z| &gt; 2.5 or volume &gt; 3x 7d MA) across Solana
            tokens, major crypto, and Solana tokenized RWAs — paired automatically with grounded
            root causes.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSyncNow}
            disabled={syncing}
          >
            {syncing ? "Scanning 30 Assets..." : "Sync Live Volatility"}
          </button>
          <button type="button" className="btn" onClick={() => void loadData()} disabled={loading}>
            Refresh
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "12px",
        }}
      >
        <div className="panel" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase" }}>
            Curated Universe
          </div>
          <div className="tabular" style={{ fontSize: "1.45rem", fontWeight: 700 }}>
            {assets.length} Assets
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
            20 Solana • 5 Major • 5 RWA
          </div>
        </div>

        <div className="panel" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase" }}>
            Attributed Anomalies
          </div>
          <div className="tabular" style={{ fontSize: "1.45rem", fontWeight: 700, color: "#f59e0b" }}>
            {activeAnomalyCount} Active
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
            Beta-filtered &amp; LLM-grounded
          </div>
        </div>

        <div className="panel" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase" }}>
            Decoupling Rotations
          </div>
          <div className="tabular" style={{ fontSize: "1.45rem", fontWeight: 700, color: "#a855f7" }}>
            {decouplings.length} Detected
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
            Cross-asset winners vs losers
          </div>
        </div>

        <div className="panel" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase" }}>
            Last Sync
          </div>
          <div className="tabular" style={{ fontSize: "1.05rem", fontWeight: 600, marginTop: "6px" }}>
            {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : "Not synced yet"}
          </div>
          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
            SQLite cached • 5m cadence
          </div>
        </div>
      </section>

      {error && (
        <div
          className="panel"
          style={{
            borderColor: "#7f1d1d",
            background: "#1c0d12",
            color: "#fecaca",
            fontSize: "0.88rem",
          }}
        >
          <strong>API Connection Notice:</strong> {error}
        </div>
      )}

      {/* Cross-Asset Decoupling Radar */}
      {decouplings.length > 0 && (
        <section className="panel" style={{ display: "grid", gap: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
              Cross-Asset Decoupling Radar (Narrative Rotations)
            </h2>
            <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
              Simultaneous winners &amp; losers within 4h windows
            </span>
          </div>

          <div style={{ display: "grid", gap: "10px" }}>
            {decouplings.slice(0, 2).map((ev) => (
              <div
                key={ev.id}
                style={{
                  background: "#090f1d",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  padding: "14px",
                  display: "grid",
                  gap: "10px",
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
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <CatalystBadge tag={ev.catalystTag} />
                    <strong style={{ fontSize: "0.95rem" }}>{ev.narrativeTitle}</strong>
                  </div>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                    {new Date(ev.detectedAt).toLocaleString()}
                  </span>
                </div>

                <p style={{ fontSize: "0.86rem", color: "#cbd5e1" }}>{ev.summary}</p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {ev.winners.map((w) => (
                    <Link
                      key={w.assetId}
                      href={`/assets/${w.assetId}`}
                      className="pill tabular"
                      style={{
                        background: "rgba(34,197,94,0.14)",
                        border: "1px solid rgba(34,197,94,0.4)",
                        color: "#86efac",
                      }}
                    >
                      ▲ {w.symbol} {formatPct(w.returnPct)} ({w.zScore}σ)
                    </Link>
                  ))}
                  {ev.losers.map((l) => (
                    <Link
                      key={l.assetId}
                      href={`/assets/${l.assetId}`}
                      className="pill tabular"
                      style={{
                        background: "rgba(239,68,68,0.14)",
                        border: "1px solid rgba(239,68,68,0.4)",
                        color: "#fca5a5",
                      }}
                    >
                      ▼ {l.symbol} {formatPct(l.returnPct)} ({l.zScore}σ)
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Category Tabs + Search */}
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {(
            [
              ["all", "All Assets"],
              ["solana_token", "Solana Tokens"],
              ["major_crypto", "Major Crypto"],
              ["tokenized_rwa", "Tokenized RWAs"],
              ["wallet", "My Solana Wallet"],
            ] as Array<[TabKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tab ${tab === key ? "active" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab !== "wallet" && (
          <input
            type="text"
            className="input"
            placeholder="Filter by ticker, name, sector..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: "260px" }}
          />
        )}
      </section>

      {/* Tab Content: My Solana Wallet Scanner OR Screener Table */}
      {tab === "wallet" ? (
        <section className="panel" style={{ display: "grid", gap: "16px" }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "4px" }}>
              Solana Wallet Portfolio Catalyst Scanner
            </h2>
            <p style={{ color: "var(--muted)", fontSize: "0.86rem" }}>
              Connect Phantom/Solflare or paste any Solana address to inspect your SPL holdings
              via Helius RPC and see active volatility catalysts + 72h risks.
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleConnectBrowserWallet()}
            >
              Connect Phantom / Solflare
            </button>
            <input
              type="text"
              className="input"
              placeholder="Or paste Solana wallet address (base58)..."
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              style={{ flex: "1 1 320px" }}
            />
            <button
              type="button"
              className="btn"
              disabled={walletScanning || !walletInput.trim()}
              onClick={() => void scanWallet(walletInput)}
            >
              {walletScanning ? "Scanning SPL Tokens..." : "Scan Wallet"}
            </button>
          </div>

          {walletError && (
            <div style={{ color: "#fca5a5", fontSize: "0.86rem" }}>{walletError}</div>
          )}

          {walletResult && (
            <div style={{ display: "grid", gap: "12px" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                Found <strong>{walletResult.holdings.length}</strong> SPL token accounts •{" "}
                <strong>{walletResult.activeCatalystAlerts}</strong> active catalyst alerts
              </div>

              {walletResult.holdings.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
                  No non-zero SPL token balances found on this address.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Token</th>
                        <th>Balance</th>
                        <th>Active Catalyst</th>
                        <th>Upcoming 72h Risks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {walletResult.holdings.slice(0, 25).map((h) => (
                        <tr key={h.mint}>
                          <td>
                            {h.assetId ? (
                              <Link
                                href={`/assets/${h.assetId}`}
                                style={{ fontWeight: 700, color: "#93c5fd" }}
                              >
                                {h.symbol}
                              </Link>
                            ) : (
                              <strong>{h.symbol}</strong>
                            )}
                            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                              {h.mint.slice(0, 8)}...{h.mint.slice(-6)}
                            </div>
                          </td>
                          <td className="tabular">{h.balanceUi.toLocaleString()}</td>
                          <td>
                            {h.latestAnomaly ? (
                              <div style={{ display: "grid", gap: "4px" }}>
                                <CatalystBadge
                                  tag={h.latestAnomaly.attribution.primaryCatalystTag}
                                  confidenceScore={h.latestAnomaly.attribution.confidenceScore}
                                />
                                <span style={{ fontSize: "0.8rem", color: "#cbd5e1" }}>
                                  {h.latestAnomaly.attribution.explanation}
                                </span>
                              </div>
                            ) : (
                              <span style={{ color: "var(--muted)" }}>No active anomaly</span>
                            )}
                          </td>
                          <td className="tabular">{h.upcomingRisksCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <section className="panel" style={{ padding: "0", overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Price</th>
                  {(
                    [
                      ["mcap", "Market Cap"],
                      ["change1h", "1h"],
                      ["change24h", "24h"],
                      ["change7d", "7d"],
                    ] as Array<[SortColumn, string]>
                  ).map(([col, label]) => {
                    const active = sortCol === col;
                    const arrow = active ? (sortDir === "desc" ? " ▼" : " ▲") : " ⇅";
                    return (
                      <th key={col}>
                        <button
                          type="button"
                          onClick={() => handleHeaderSort(col)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: active ? "#f8fafc" : "var(--muted)",
                            font: "inherit",
                            textTransform: "inherit",
                            letterSpacing: "inherit",
                            cursor: "pointer",
                            padding: 0,
                          }}
                          title={`Sort by ${label} (${active && sortDir === "desc" ? "lowest first" : "highest first"})`}
                        >
                          {label}
                          <span style={{ opacity: active ? 1 : 0.45 }}>{arrow}</span>
                        </button>
                      </th>
                    );
                  })}
                  <th>24h Volume</th>
                  <th>
                    <button
                      type="button"
                      onClick={() => handleHeaderSort("zscore")}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: sortCol === "zscore" ? "#f8fafc" : "var(--muted)",
                        font: "inherit",
                        textTransform: "inherit",
                        letterSpacing: "inherit",
                        cursor: "pointer",
                        padding: 0,
                      }}
                      title="Sort by Volatility Z-Score"
                    >
                      Vol Z-Score
                      <span style={{ opacity: sortCol === "zscore" ? 1 : 0.45 }}>
                        {sortCol === "zscore" ? (sortDir === "desc" ? " ▼" : " ▲") : " ⇅"}
                      </span>
                    </button>
                  </th>
                  <th>Primary Catalyst</th>
                  <th>Grounded Root Cause</th>
                </tr>
              </thead>
              <tbody>
                {loading && assets.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: "32px", color: "var(--muted)" }}>
                      Loading live screener from CoinGecko API...
                    </td>
                  </tr>
                ) : filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: "32px", color: "var(--muted)" }}>
                      No assets match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((row) => {
                    const attr = row.latestAttribution;
                    const chg1h = row.market?.change1hPct;
                    const chg24h = row.market?.change24hPct;
                    const chg7d = row.market?.change7dPct;
                    return (
                      <tr key={row.id}>
                        <td>
                          <Link href={`/assets/${row.id}`} style={{ display: "block" }}>
                            <div style={{ fontWeight: 700, color: "#f8fafc" }}>
                              {row.symbol}{" "}
                              <span style={{ fontWeight: 400, color: "var(--muted)", fontSize: "0.8rem" }}>
                                {row.name}
                              </span>
                            </div>
                            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                              {row.sector} • {row.chain}
                            </div>
                          </Link>
                        </td>
                        <td className="tabular" style={{ fontWeight: 600 }}>
                          {formatUsd(row.market?.priceUsd)}
                        </td>
                        <td className="tabular" style={{ color: "#cbd5e1" }}>
                          {formatUsd(row.market?.marketCapUsd)}
                        </td>
                        <td
                          className="tabular"
                          style={{
                            color:
                              chg1h === undefined
                                ? "var(--muted)"
                                : chg1h >= 0
                                  ? "var(--green)"
                                  : "var(--red)",
                          }}
                        >
                          {formatPct(chg1h)}
                        </td>
                        <td
                          className="tabular"
                          style={{
                            color:
                              chg24h === undefined
                                ? "var(--muted)"
                                : chg24h >= 0
                                  ? "var(--green)"
                                  : "var(--red)",
                          }}
                        >
                          {formatPct(chg24h)}
                        </td>
                        <td
                          className="tabular"
                          style={{
                            fontWeight: 600,
                            color:
                              chg7d === undefined
                                ? "var(--muted)"
                                : chg7d >= 0
                                  ? "var(--green)"
                                  : "var(--red)",
                          }}
                        >
                          {formatPct(chg7d)}
                        </td>
                        <td className="tabular" style={{ color: "#cbd5e1" }}>
                          {formatUsd(row.market?.volume24hUsd)}
                        </td>
                        <td>
                          <ZScorePill z={attr?.anomaly.zScore} />
                        </td>
                        <td>
                          {attr ? (
                            <CatalystBadge
                              tag={attr.attribution.primaryCatalystTag}
                              confidenceScore={attr.attribution.confidenceScore}
                            />
                          ) : (
                            <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                              Normal regime
                            </span>
                          )}
                        </td>
                        <td style={{ maxWidth: "340px", fontSize: "0.82rem", color: "#cbd5e1" }}>
                          {attr ? (
                            <div style={{ display: "grid", gap: "4px" }}>
                              <span>{attr.attribution.explanation}</span>
                              <Link
                                href={`/embed/${encodeURIComponent(attr.anomaly.id)}`}
                                style={{ fontSize: "0.75rem", color: "#60a5fa" }}
                              >
                                Share Story Card →
                              </Link>
                            </div>
                          ) : (
                            <Link
                              href={`/assets/${row.id}`}
                              style={{ color: "#60a5fa", fontSize: "0.8rem" }}
                            >
                              Inspect Chart &amp; DNA →
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
