"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
} from "../lib/api-client";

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

export function AssetDeepDiveClient({ assetId }: { assetId: string }) {
  const [windowLabel, setWindowLabel] = useState<VolatilityWindow>("3m");
  const [volData, setVolData] = useState<AssetVolatilityResponse | null>(null);
  const [dna, setDna] = useState<VolatilityDnaProfile | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAsset = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load asset data");
    } finally {
      setLoading(false);
    }
  }, [assetId, windowLabel]);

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
            <Link href="/" style={{ color: "#60a5fa" }}>
              ← Back to Screener
            </Link>
          </div>
          <h1 style={{ fontSize: "1.7rem", fontWeight: 700 }}>
            {volData?.asset.symbol ?? assetId.toUpperCase()}{" "}
            <span style={{ fontWeight: 400, color: "var(--muted)", fontSize: "1.05rem" }}>
              {volData?.asset.name ?? ""}
            </span>
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.86rem" }}>
            {volData?.asset.sector ?? "Asset"} • Chain: {volData?.asset.chain ?? "—"} • Benchmark:{" "}
            {volData?.asset.benchmarkId.toUpperCase() ?? "BTC"}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
          {WINDOWS.map((w) => (
            <button
              key={w.key}
              type="button"
              className={`tab ${windowLabel === w.key ? "active" : ""}`}
              onClick={() => setWindowLabel(w.key)}
            >
              {w.label}
            </button>
          ))}
          <CoinGeckoAttribution compact />
        </div>
      </div>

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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
          gap: "20px",
        }}
      >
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
