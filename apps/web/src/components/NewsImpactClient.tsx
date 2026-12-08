"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { GlobalMarketRegime, NewsWithTokenImpact } from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import {
  fetchApi,
  formatPct,
  formatUsd,
  type NewsCategoryBreakdownItem,
  type NewsImpactResponse,
} from "../lib/api-client";

export function NewsImpactClient() {
  const searchParams = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const paramTheme = searchParams.get("theme");
    const paramCategory = searchParams.get("category");
    if (paramTheme) {
      setSelectedTheme(paramTheme);
      setSelectedCategory("all");
    } else if (paramCategory) {
      setSelectedCategory(paramCategory);
      setSelectedTheme("all");
    } else {
      setSelectedTheme("all");
      setSelectedCategory("all");
    }
  }, [searchParams]);
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    NewsCategoryBreakdownItem[]
  >([]);
  const [themes, setThemes] = useState<
    Array<{ id: string; label: string; colorHex: string }>
  >([]);
  const [regime, setRegime] = useState<GlobalMarketRegime | null>(null);
  const [items, setItems] = useState<NewsWithTokenImpact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNews = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<NewsImpactResponse>(
        force ? "/api/v1/news/impact?refresh=1" : "/api/v1/news/impact",
      );
      setItems(res.items);
      setCategoryBreakdown(res.categoryBreakdown ?? []);
      setThemes(res.themes);
      setRegime(res.globalRegime);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load News & Catalyst Intelligence feed",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.catalystCategory !== selectedCategory) {
        return false;
      }
      if (selectedTheme !== "all" && item.themeId !== selectedTheme) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.themeLabel.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q) ||
        item.affectedTokens.some((t) => t.symbol.toLowerCase().includes(q))
      );
    });
  }, [items, selectedCategory, selectedTheme, search]);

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
            News &amp; Catalyst Intelligence Hub
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", maxWidth: "800px" }}>
            Live breakdown across all 5 market-moving catalyst types — <strong>Macro &amp; News</strong>,{" "}
            <strong>Chain Upgrades</strong>, <strong>Unstake &amp; TVL Liquidity</strong>,{" "}
            <strong>Whale &amp; Treasury Flows</strong>, and <strong>Upcoming News &amp; Upgrades</strong>{" "}
            — paired with affected token prices (Market Cap, 24h, 7d) directly underneath each item.
          </p>
        </div>

        <button type="button" className="btn" onClick={() => void loadNews(true)} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh All Feeds"}
        </button>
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
              Data Attribution
            </div>
            <CoinGeckoAttribution compact />
          </div>
        </section>
      )}

      {/* Breakdown by Catalyst Type (Clickable Cards) */}
      {categoryBreakdown.length > 0 && (
        <section style={{ display: "grid", gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: "0.95rem", fontWeight: 700, color: "#cbd5e1" }}>
              Breakdown by Catalyst Type (Click to Filter)
            </h2>
            {selectedCategory !== "all" && (
              <button
                type="button"
                className="btn"
                style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                onClick={() => setSelectedCategory("all")}
              >
                Show All Types ({items.length})
              </button>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "10px",
            }}
          >
            {categoryBreakdown.map((cat) => {
              const isSelected = selectedCategory === cat.tag;
              return (
                <button
                  key={cat.tag}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) => (prev === cat.tag ? "all" : cat.tag))
                  }
                  style={{
                    textAlign: "left",
                    cursor: "pointer",
                    background: isSelected ? "#132038" : "var(--surface)",
                    borderTop: `3px solid ${cat.colorHex}`,
                    borderRight: `1px solid ${isSelected ? cat.colorHex : "var(--border)"}`,
                    borderBottom: `1px solid ${isSelected ? cat.colorHex : "var(--border)"}`,
                    borderLeft: `1px solid ${isSelected ? cat.colorHex : "var(--border)"}`,
                    borderRadius: "10px",
                    padding: "12px 14px",
                    display: "grid",
                    gap: "6px",
                    color: "var(--text)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>{cat.label}</span>
                    <span
                      className="pill tabular"
                      style={{
                        background: `${cat.colorHex}22`,
                        border: `1px solid ${cat.colorHex}66`,
                        color: "#f8fafc",
                      }}
                    >
                      {cat.count}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {cat.latestTitle ?? "No active events in window"}
                  </div>
                </button>
              );
            })}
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

      {/* Narrative Theme Sub-Filters & Search */}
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
            All Narratives ({items.length})
          </button>
          {themes.map((t) => {
            const count = items.filter((i) => i.themeId === t.id).length;
            if (count === 0) return null;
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
          placeholder="Search quantum, RSA, NVDA, whale, upgrade..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: "300px" }}
        />
      </section>

      {/* News & Catalyst Feed Cards with Affected Token Strips */}
      <section style={{ display: "grid", gap: "14px" }}>
        {loading && items.length === 0 ? (
          <div className="panel" style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}>
            Loading News, Chain Upgrades, Unstake/TVL &amp; Whale Flows...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="panel" style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}>
            No catalyst events match this filter.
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
                  <CatalystBadge tag={news.catalystCategory} />
                  {news.catalystCategory === "NEWS_SHOCK" && (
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
                  )}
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
                    style={{ fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}
                  >
                    {news.title} ↗
                  </a>
                ) : (
                  <h2 style={{ fontSize: "1.06rem", fontWeight: 700 }}>{news.title}</h2>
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

              {/* Affected Major Tokens Directly Below Each News / Catalyst Item */}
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
                    Affected Related Tokens (Price, Market Cap, 24h &amp; 7d Impact)
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))",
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
                          <div style={{ fontSize: "0.72rem", color: "var(--muted)" }} className="tabular">
                            MCap: {formatUsd(tok.marketCapUsd)}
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
