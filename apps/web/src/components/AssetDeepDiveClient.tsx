"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CATALYST_TAXONOMY,
  type CatalystTag,
  type VolatilityDnaProfile,
  type VolatilityWindow,
} from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { VolatilityChart } from "./VolatilityChart";
import {
  fetchApi,
  formatPct,
  formatUsd,
  type AssetVolatilityResponse,
  type OnchainSolanaAnalysisResponse,
  type ScreenerAssetRow,
  type ScreenerResponse,
} from "../lib/api-client";

const BASE58_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const WINDOWS: Array<{ key: VolatilityWindow; label: string }> = [
  { key: "1h", label: "1h" },
  { key: "4h", label: "4h" },
  { key: "24h", label: "24h" },
  { key: "7d", label: "7d" },
  { key: "1m", label: "1m" },
  { key: "3m", label: "3m" },
  { key: "1y", label: "1y" },
  { key: "max", label: "Max" },
];

export function AssetDeepDiveClient({
  assetId,
  mode,
}: {
  assetId: string;
  mode?: string;
}) {
  const router = useRouter();
  const isOnchainMode = mode === "onchain" || BASE58_MINT_RE.test(assetId);
  const [windowLabel, setWindowLabel] = useState<VolatilityWindow>("3m");
  const [volData, setVolData] = useState<AssetVolatilityResponse | null>(null);
  const [onchainData, setOnchainData] =
    useState<OnchainSolanaAnalysisResponse | null>(null);
  const [dna, setDna] = useState<VolatilityDnaProfile | null>(null);
  const [allAssets, setAllAssets] = useState<ScreenerAssetRow[]>([]);
  const [tokenQuery, setTokenQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchApi<ScreenerResponse>("/api/v1/screener")
      .then((res) => setAllAssets(res.assets))
      .catch(() => {});
  }, []);

  const searchMatches = useMemo(() => {
    const q = tokenQuery.trim().toLowerCase();
    if (!q) return allAssets.slice(0, 8);
    return allAssets
      .filter(
        (a) =>
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q) ||
          a.sector.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [allAssets, tokenQuery]);

  const jumpToAsset = (id: string) => {
    setTokenQuery("");
    setSearchFocused(false);
    const trimmed = id.trim();
    if (BASE58_MINT_RE.test(trimmed)) {
      router.push(`/assets/${encodeURIComponent(trimmed)}?mode=onchain`);
    } else {
      router.push(`/assets/${encodeURIComponent(trimmed)}`);
    }
  };

  const loadAsset = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isOnchainMode) {
        const res = await fetchApi<OnchainSolanaAnalysisResponse>(
          `/api/v1/analyze/solana/${encodeURIComponent(assetId)}`,
        );
        setOnchainData(res);
        setVolData({
          asset: res.asset,
          window: "1h",
          attribution: res.attribution,
          stats: res.stats,
          candles: res.candles,
          anomalies: res.anomalies,
        });
        setDna(null);
        if (res.anomalies.length > 0) {
          setSelectedEventId(res.anomalies[0]!.anomaly.id);
        }
      } else {
        setOnchainData(null);
        const [vol, dnaRes] = await Promise.all([
          fetchApi<AssetVolatilityResponse>(
            `/api/v1/screener/${encodeURIComponent(assetId)}/volatility?window=${windowLabel}`,
          ),
          fetchApi<VolatilityDnaProfile>(
            `/api/v1/attributions/${encodeURIComponent(assetId)}/dna?days=90`,
          ).catch(() => null),
        ]);
        setVolData(vol);
        setDna(dnaRes);
        if (vol.anomalies.length > 0) {
          setSelectedEventId((prev) => prev ?? vol.anomalies[0]!.anomaly.id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load asset data");
    } finally {
      setLoading(false);
    }
  }, [assetId, windowLabel, isOnchainMode]);

  useEffect(() => {
    void loadAsset();
  }, [loadAsset]);

  const selectedAnomaly =
    volData?.anomalies.find((a) => a.anomaly.id === selectedEventId) ??
    volData?.anomalies[0];

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ fontSize: "0.82rem", color: "var(--muted)", marginBottom: "4px" }}>
            <Link href="/screener" style={{ color: "#60a5fa" }}>
              ← Back to Screener
            </Link>
          </div>
          <h1 style={{ fontSize: "1.7rem", fontWeight: 700 }}>
            {volData?.asset.symbol ?? (isOnchainMode ? `${assetId.slice(0, 6)}…` : assetId.toUpperCase())}{" "}
            <span style={{ fontWeight: 400, color: "var(--muted)", fontSize: "1.05rem" }}>
              {volData?.asset.name ?? ""}
            </span>
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.86rem" }}>
            {volData?.asset.sector ?? "Asset"} • Chain: {volData?.asset.chain ?? "—"} • Benchmark:{" "}
            {volData?.asset.benchmarkId.toUpperCase() ?? "BTC"}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          {/* Deep Dive Token Search Bar (also accepts any Solana Mint Address) */}
          <div style={{ position: "relative" }}>
            <input
              type="text"
              className="input"
              placeholder="Search token or paste Solana mint..."
              value={tokenQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
              onChange={(e) => setTokenQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const trimmed = tokenQuery.trim();
                  if (BASE58_MINT_RE.test(trimmed)) {
                    jumpToAsset(trimmed);
                  } else if (searchMatches[0]) {
                    jumpToAsset(searchMatches[0].id);
                  }
                }
              }}
              style={{ width: "260px", padding: "7px 12px", fontSize: "0.84rem" }}
            />
            {searchFocused && searchMatches.length > 0 && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 6px)",
                  left: 0,
                  right: 0,
                  background: "rgba(9, 13, 24, 0.97)",
                  backdropFilter: "blur(18px)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  borderRadius: "10px",
                  boxShadow: "0 18px 42px rgba(0, 0, 0, 0.75)",
                  overflow: "hidden",
                  zIndex: 40,
                }}
              >
                {searchMatches.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      jumpToAsset(a.id);
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 12px",
                      background: "transparent",
                      border: "none",
                      borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                      color: "#f8fafc",
                      cursor: "pointer",
                      textAlign: "left",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span>
                      <strong>{a.symbol}</strong>{" "}
                      <span style={{ color: "var(--muted)", fontSize: "0.76rem" }}>
                        {a.name}
                      </span>
                    </span>
                    <span className="tabular" style={{ color: "#cbd5e1", fontSize: "0.78rem" }}>
                      {formatUsd(a.market?.priceUsd)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isOnchainMode &&
            WINDOWS.map((w) => (
              <button
                key={w.key}
                type="button"
                className={`tab ${windowLabel === w.key ? "active" : ""}`}
                onClick={() => setWindowLabel(w.key)}
              >
                {w.label}
              </button>
            ))}
          {isOnchainMode && (
            <span
              className="badge"
              style={{
                background: "rgba(59, 130, 246, 0.16)",
                border: "1px solid rgba(96, 165, 250, 0.45)",
                color: "#bfdbfe",
              }}
            >
              On-Chain 1h Pool • 10m SWR
            </span>
          )}
          <CoinGeckoAttribution compact />
        </div>
      </div>

      {/* Long-Tail On-Chain Solana Summary Banner */}
      {isOnchainMode && onchainData && (
        <section
          className="panel"
          style={{
            display: "grid",
            gap: "12px",
            borderColor:
              onchainData.regime === "HIGH_VOL"
                ? "rgba(239, 68, 68, 0.45)"
                : onchainData.regime === "ELEVATED"
                  ? "rgba(245, 158, 11, 0.45)"
                  : "rgba(59, 130, 246, 0.35)",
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
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span
                className="badge"
                style={{
                  background:
                    onchainData.regime === "HIGH_VOL"
                      ? "rgba(239, 68, 68, 0.2)"
                      : onchainData.regime === "ELEVATED"
                        ? "rgba(245, 158, 11, 0.2)"
                        : "rgba(34, 197, 94, 0.16)",
                  color:
                    onchainData.regime === "HIGH_VOL"
                      ? "#fca5a5"
                      : onchainData.regime === "ELEVATED"
                        ? "#fcd34d"
                        : "#86efac",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                REGIME: {onchainData.regime}
              </span>
              <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontFamily: "ui-monospace, monospace" }}>
                Mint: {onchainData.asset.solanaMint}
              </span>
              {onchainData.asset.topPoolName && (
                <span style={{ fontSize: "0.78rem", color: "#cbd5e1" }}>
                  Top Pool: <strong>{onchainData.asset.topPoolName}</strong>
                </span>
              )}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
              {onchainData.cached ? "10m SWR Cache HIT" : "Live On-Chain Scan"} •{" "}
              {onchainData.llmInvoked ? "Gemini Attribution Active" : "Deterministic Guard (0 LLM Tokens)"}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: "10px",
            }}
          >
            <div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>On-Chain Spot</div>
              <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                {formatUsd(onchainData.asset.priceUsd)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>Market Cap / FDV</div>
              <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                {formatUsd(onchainData.asset.marketCapUsd ?? onchainData.asset.fdvUsd)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>24h DEX Volume</div>
              <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                {formatUsd(onchainData.asset.volume24hUsd)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>1h / 24h Move</div>
              <div className="tabular" style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                <span style={{ color: (onchainData.asset.change1hPct ?? 0) >= 0 ? "var(--green)" : "var(--red)" }}>
                  {formatPct(onchainData.asset.change1hPct)}
                </span>{" "}
                /{" "}
                <span style={{ color: (onchainData.asset.change24hPct ?? 0) >= 0 ? "var(--green)" : "var(--red)" }}>
                  {formatPct(onchainData.asset.change24hPct)}
                </span>
              </div>
            </div>
          </div>

          <p style={{ fontSize: "0.86rem", color: "#cbd5e1", lineHeight: 1.5 }}>
            {onchainData.summaryNote}
          </p>
        </section>
      )}

      {error && (
        <div
          className="panel"
          style={{ borderColor: "#7f1d1d", background: "#1c0d12", color: "#fecaca" }}
        >
          {error}
        </div>
      )}

      {/* Rolling Quantitative Stats Strip */}
      {volData?.stats && (
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "12px",
          }}
        >
          <div className="panel" style={{ padding: "12px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>Latest Candle Return</div>
            <div
              className="tabular"
              style={{
                fontSize: "1.3rem",
                fontWeight: 700,
                color: volData.stats.latestReturnPct >= 0 ? "var(--green)" : "var(--red)",
              }}
            >
              {formatPct(volData.stats.latestReturnPct)}
            </div>
          </div>

          <div className="panel" style={{ padding: "12px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
              Rolling Z-Score ({windowLabel})
            </div>
            <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 700 }}>
              {volData.stats.zScore > 0 ? "+" : ""}
              {volData.stats.zScore.toFixed(2)}σ
            </div>
          </div>

          <div className="panel" style={{ padding: "12px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>Realized Volatility</div>
            <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 700 }}>
              {volData.stats.realizedVolatilityPct.toFixed(2)}%
            </div>
          </div>

          <div className="panel" style={{ padding: "12px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>Volume vs 7d MA</div>
            <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 700 }}>
              {volData.stats.volumeRatioVs7dMa.toFixed(2)}x
            </div>
          </div>
        </section>
      )}

      {/* Annotated Candlestick Chart */}
      <section className="panel" style={{ display: "grid", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "1.02rem", fontWeight: 700 }}>
            Annotated Volatility Chart ({windowLabel} Candles)
          </h2>
          <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
            {loading ? "Loading candles..." : `${volData?.candles.length ?? 0} candles • ${volData?.anomalies.length ?? 0} catalyst markers`}
          </span>
        </div>

        <VolatilityChart
          candles={volData?.candles ?? []}
          anomalies={volData?.anomalies ?? []}
          selectedEventId={selectedEventId}
        />
      </section>

      {/* Two-Column Lower Section: Catalyst Timeline + Volatility DNA */}
      <div className="deep-dive-grid">
        {/* Catalyst Timeline */}
        <section className="panel" style={{ display: "grid", gap: "14px", alignContent: "start" }}>
          <h2 style={{ fontSize: "1.02rem", fontWeight: 700 }}>
            Attributed Catalyst Timeline
          </h2>

          {!volData || volData.anomalies.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
              No volatility anomalies recorded for this asset yet. Run{" "}
              <code>npm run backfill:dna</code> or click &quot;Sync Live Volatility&quot; on the
              Screener.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "10px" }}>
              {volData.anomalies.slice(0, 12).map((item) => {
                const active = item.anomaly.id === selectedAnomaly?.anomaly.id;
                return (
                  <div
                    key={item.anomaly.id}
                    onClick={() => setSelectedEventId(item.anomaly.id)}
                    style={{
                      cursor: "pointer",
                      padding: "12px",
                      borderRadius: "10px",
                      background: active ? "#132038" : "#090f1d",
                      border: `1px solid ${active ? "#3b82f6" : "var(--border)"}`,
                      display: "grid",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "6px",
                      }}
                    >
                      <CatalystBadge
                        tag={item.attribution.primaryCatalystTag}
                        confidenceScore={item.attribution.confidenceScore}
                      />
                      <span className="tabular" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                        <span
                          style={{
                            color: item.anomaly.returnPct >= 0 ? "var(--green)" : "var(--red)",
                          }}
                        >
                          {formatPct(item.anomaly.returnPct)}
                        </span>{" "}
                        ({item.anomaly.zScore}σ • {formatUsd(item.anomaly.priceUsd)})
                      </span>
                    </div>

                    <p style={{ fontSize: "0.84rem", color: "#cbd5e1" }}>
                      {item.attribution.explanation}
                    </p>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "0.75rem",
                        color: "var(--muted)",
                      }}
                    >
                      <span>
                        {new Date(item.anomaly.detectedAt).toLocaleString()} •{" "}
                        {item.attribution.modelUsed}
                      </span>
                      <Link
                        href={`/embed/${encodeURIComponent(item.anomaly.id)}`}
                        style={{ color: "#60a5fa", fontWeight: 600 }}
                      >
                        Share PNG Card →
                      </Link>
                    </div>

                    {item.attribution.sources.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {item.attribution.sources.map((src, i) => (
                          <a
                            key={`${src.title}-${i}`}
                            href={src.url || "#"}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              fontSize: "0.74rem",
                              color: "#93c5fd",
                              textDecoration: "underline",
                            }}
                          >
                            [{src.sourceName}] {src.title.slice(0, 48)}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 90-Day Volatility DNA */}
        <section className="panel" style={{ display: "grid", gap: "14px", alignContent: "start" }}>
          <div>
            <h2 style={{ fontSize: "1.02rem", fontWeight: 700 }}>
              90-Day Volatility DNA Fingerprint
            </h2>
            <p style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              Historical breakdown of what drives {volData?.asset.symbol ?? assetId.toUpperCase()}
              &apos;s &gt;{dna?.thresholdPct ?? 5}% price moves.
            </p>
          </div>

          {!dna || dna.totalSignificantMoves === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
              No historical &gt;5% moves stored yet. Run <code>npm run backfill:dna</code> to
              populate 90 days of CoinGecko historical anomalies.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              <div style={{ fontSize: "0.84rem", color: "#cbd5e1" }}>
                Analyzed <strong>{dna.totalSignificantMoves}</strong> significant moves over the
                last <strong>{dna.lookbackDays} days</strong>:
              </div>

              {/* Stacked Horizontal Bar */}
              <div
                style={{
                  display: "flex",
                  height: "18px",
                  borderRadius: "999px",
                  overflow: "hidden",
                  background: "#090f1d",
                  border: "1px solid var(--border)",
                }}
              >
                {dna.breakdown.map((b) => {
                  const meta = CATALYST_TAXONOMY[b.category as CatalystTag];
                  return (
                    <div
                      key={b.category}
                      style={{
                        width: `${b.sharePct}%`,
                        background: meta?.colorHex ?? "#64748b",
                      }}
                      title={`${meta?.label ?? b.category}: ${b.sharePct}%`}
                    />
                  );
                })}
              </div>

              {/* Breakdown Rows */}
              <div style={{ display: "grid", gap: "8px" }}>
                {dna.breakdown.map((b) => {
                  const tag = b.category as CatalystTag;
                  return (
                    <div
                      key={b.category}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        background: "#090f1d",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <CatalystBadge tag={tag} />
                      <div className="tabular" style={{ fontSize: "0.84rem" }}>
                        <strong>{b.sharePct}%</strong>{" "}
                        <span style={{ color: "var(--muted)" }}>
                          ({b.eventCount} moves • avg ±{b.avgAbsReturnPct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
