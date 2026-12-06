"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { GlobalMarketRegime, NewsWithTokenImpact } from "@cvae/shared";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import {
  fetchApi,
  formatPct,
  formatUsd,
  type NewsImpactResponse,
} from "../lib/api-client";

export function NewsImpactClient() {
  const [sourceMode, setSourceMode] = useState<"all" | "coingecko">("all");
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [themes, setThemes] = useState<
    Array<{ id: string; label: string; colorHex: string }>
  >([]);
  const [regime, setRegime] = useState<GlobalMarketRegime | null>(null);
  const [items, setItems] = useState<NewsWithTokenImpact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (sourceMode === "coingecko") qs.set("source", "coingecko");
      const res = await fetchApi<NewsImpactResponse>(
        `/api/v1/news/impact${qs.toString() ? `?${qs.toString()}` : ""}`,
      );
      setItems(res.items);
      setThemes(res.themes);
      setRegime(res.globalRegime);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load CoinGecko News impact feed",
      );
    } finally {
      setLoading(false);
    }
  }, [sourceMode]);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedTheme !== "all" && item.themeId !== selectedTheme) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.themeLabel.toLowerCase().includes(q) ||
        item.affectedTokens.some((t) => t.symbol.toLowerCase().includes(q))
      );
    });
  }, [items, selectedTheme, search]);

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Header */}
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
          <h1 style={{ fontSize: "1.7rem", fontWeight: 700, marginBottom: "6px" }}>
            Major CoinGecko News &amp; Token Impact Explorer
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", maxWidth: "780px" }}>
            Aggregates major CoinGecko News &amp; macro headlines, classifies narrative shocks
            (Quantum/ECC/RSA cryptography, AI/NVDA equities, DeFi TVL drains, Macro policy), and
            maps each headline directly to affected token prices (24h &amp; 7d).
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            className={`tab ${sourceMode === "all" ? "active" : ""}`}
            onClick={() => setSourceMode("all")}
          >
            CoinGecko + Macro RSS
          </button>
          <button
            type="button"
            className={`tab ${sourceMode === "coingecko" ? "active" : ""}`}
            onClick={() => setSourceMode("coingecko")}
          >
            CoinGecko News Only
          </button>
          <button type="button" className="btn" onClick={() => void loadNews()} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </section>

      {/* Global Market & DeFi Liquidity Regime Strip */}
      {regime && (
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "12px",
          }}
        >
          <div className="panel" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)", textTransform: "uppercase" }}>
              Global Crypto Market Cap
            </div>
            <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
              {formatUsd(regime.totalMarketCapUsd)}
            </div>
            <div
              className="tabular"
              style={{
                fontSize: "0.8rem",
                color:
                  (regime.marketCapChange24hPct ?? 0) >= 0 ? "var(--green)" : "var(--red)",
              }}
            >
              24h: {formatPct(regime.marketCapChange24hPct)}
            </div>
          </div>

          <div className="panel" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)", textTransform: "uppercase" }}>
              Total DeFi TVL &amp; 7d Liquidity
            </div>
            <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
              {formatUsd(regime.defiTvlUsd)}
            </div>
            <div
              className="tabular"
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                color:
                  (regime.defiTvlChange7dPct ?? 0) <= -5
                    ? "var(--red)"
                    : (regime.defiTvlChange7dPct ?? 0) >= 0
                      ? "var(--green)"
                      : "var(--amber)",
              }}
            >
              7d TVL: {formatPct(regime.defiTvlChange7dPct)}
              {(regime.defiTvlChange7dPct ?? 0) <= -5 ? " (Liquidity Drain)" : ""}
            </div>
          </div>

          <div className="panel" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)", textTransform: "uppercase" }}>
              24h Global Spot Volume
            </div>
            <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
              {formatUsd(regime.totalVolume24hUsd)}
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
              BTC Dominance: {regime.btcDominancePct?.toFixed(1) ?? "—"}%
            </div>
          </div>

          <div className="panel" style={{ padding: "14px 16px", display: "grid", alignContent: "center" }}>
            <div style={{ fontSize: "0.74rem", color: "var(--muted)", marginBottom: "6px" }}>
              Data Sources
            </div>
            <CoinGeckoAttribution compact />
          </div>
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

      {/* Theme Filters & Search */}
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button
            type="button"
            className={`tab ${selectedTheme === "all" ? "active" : ""}`}
            onClick={() => setSelectedTheme("all")}
          >
            All Themes ({items.length})
          </button>
          {themes.map((t) => {
            const count = items.filter((i) => i.themeId === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                className={`tab ${selectedTheme === t.id ? "active" : ""}`}
                onClick={() => setSelectedTheme(t.id)}
              >
                <span
                  style={{
                    display: "inline-block",
                    width: "7px",
                    height: "7px",
                    borderRadius: "50%",
                    background: t.colorHex,
                    marginRight: "6px",
                  }}
                />
                {t.label} ({count})
              </button>
            );
          })}
        </div>

        <input
          type="text"
          className="input"
          placeholder="Search quantum, RSA, NVDA, SOL, TVL..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: "280px" }}
        />
      </section>

      {/* News Cards with Affected Token Impact Strips */}
      <section style={{ display: "grid", gap: "14px" }}>
        {loading && items.length === 0 ? (
          <div className="panel" style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}>
            Loading CoinGecko News &amp; correlating affected token prices...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="panel" style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}>
            No news headlines match this theme or search filter.
          </div>
        ) : (
          filteredItems.map((news) => (
            <article
              key={news.id}
              className="panel"
              style={{
                display: "grid",
                gap: "12px",
                borderLeft: `4px solid ${news.themeColorHex}`,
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
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span
                    className="pill"
                    style={{
                      background: `${news.themeColorHex}22`,
                      border: `1px solid ${news.themeColorHex}66`,
                      color: "#f8fafc",
                    }}
                  >
                    {news.themeLabel}
                  </span>
                  <span
                    className="pill"
                    style={{
                      background: "#0b1220",
                      border: "1px solid var(--border)",
                      color: "var(--muted)",
                    }}
                  >
                    {news.sourceName}
                  </span>
                </div>

                <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  {new Date(news.occurredAt).toLocaleString()}
                </span>
              </div>

              <div>
                {news.sourceUrl ? (
                  <a
                    href={news.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: "1.08rem", fontWeight: 700, color: "#f8fafc" }}
                  >
                    {news.title} ↗
                  </a>
                ) : (
                  <h2 style={{ fontSize: "1.08rem", fontWeight: 700 }}>{news.title}</h2>
                )}
                {news.summary && news.summary !== news.title && (
                  <p style={{ fontSize: "0.86rem", color: "#cbd5e1", marginTop: "6px" }}>
                    {news.summary}
                  </p>
                )}
              </div>

              <div
                style={{
                  fontSize: "0.8rem",
                  color: "#94a3b8",
                  background: "#090f1d",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  padding: "8px 12px",
                }}
              >
                <strong>Market Transmission:</strong> {news.impactBrief}
              </div>

              {/* Affected Major Tokens Directly Below Each News Item */}
              {news.affectedTokens.length > 0 && (
                <div style={{ display: "grid", gap: "6px" }}>
                  <div
                    style={{
                      fontSize: "0.74rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "var(--muted)",
                      fontWeight: 600,
                    }}
                  >
                    Affected Related Tokens (Live CoinGecko 24h &amp; 7d Price Impact)
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))",
                      gap: "8px",
                    }}
                  >
                    {news.affectedTokens.map((tok) => {
                      const c24 = tok.change24hPct;
                      const c7d = tok.change7dPct;
                      return (
                        <Link
                          key={tok.assetId}
                          href={`/assets/${tok.assetId}`}
                          style={{
                            background: "#080e1a",
                            border: "1px solid var(--border)",
                            borderRadius: "8px",
                            padding: "9px 11px",
                            display: "grid",
                            gap: "3px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <strong style={{ fontSize: "0.88rem", color: "#f8fafc" }}>
                              {tok.symbol}
                            </strong>
                            <span className="tabular" style={{ fontSize: "0.8rem", color: "#cbd5e1" }}>
                              {formatUsd(tok.priceUsd)}
                            </span>
                          </div>
                          <div
                            className="tabular"
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: "0.76rem",
                            }}
                          >
                            <span
                              style={{
                                color:
                                  c24 === undefined
                                    ? "var(--muted)"
                                    : c24 >= 0
                                      ? "var(--green)"
                                      : "var(--red)",
                              }}
                            >
                              24h: {formatPct(c24)}
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                color:
                                  c7d === undefined
                                    ? "var(--muted)"
                                    : c7d >= 0
                                      ? "var(--green)"
                                      : "var(--red)",
                              }}
                            >
                              7d: {formatPct(c7d)}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
