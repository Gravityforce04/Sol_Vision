"use client";

import { useState } from "react";
import Link from "next/link";
import type { NewsWithTokenImpact } from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import { formatPct } from "../lib/api-client";

interface NarrativeCarouselProps {
  newsItems: NewsWithTokenImpact[];
  loading?: boolean;
}

function pickFeaturedNews(items: NewsWithTokenImpact[]): NewsWithTokenImpact[] {
  if (items.length <= 5) return items;
  const picked: NewsWithTokenImpact[] = [];
  const usedThemes = new Set<string>();
  for (const item of items) {
    const key = `${item.catalystCategory}:${item.themeId}`;
    if (!usedThemes.has(key)) {
      usedThemes.add(key);
      picked.push(item);
      if (picked.length === 5) return picked;
    }
  }
  for (const item of items) {
    if (!picked.some((p) => p.id === item.id)) {
      picked.push(item);
      if (picked.length === 5) break;
    }
  }
  return picked;
}

/**
 * Sphere-inspired arched fanned Recent News Carousel:
 * - On-click only (clicking left/right cards or vertical ticks switches focus; no hover change)
 * - Uses only real photos provided by the news article (clean editorial typography card when no photo exists)
 * - No price overlays inside the card artwork
 */
export function NarrativeCarousel({
  newsItems,
  loading = false,
}: NarrativeCarouselProps) {
  const cards = pickFeaturedNews(newsItems);
  const [activeIndex, setActiveIndex] = useState(
    Math.min(2, Math.max(0, cards.length - 1)),
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  if (loading && cards.length === 0) {
    return (
      <section
        className="panel"
        style={{ textAlign: "center", padding: "36px 20px", color: "var(--muted)" }}
      >
        Loading recent news highlights...
      </section>
    );
  }

  if (cards.length === 0) {
    return null;
  }

  const safeActive = Math.min(activeIndex, cards.length - 1);
  const activeCard = cards[safeActive]!;

  return (
    <section
      className="panel"
      style={{
        display: "grid",
        gap: "18px",
        overflow: "hidden",
        padding: "24px 20px 22px",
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
        <div>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>
            Recent News &amp; Narrative Highlights
          </h2>
          <p style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
            Click a left or right card (or tick below) to inspect the headline and affected tokens.
          </p>
        </div>

        <Link href="/news" className="btn" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
          Open Full News Hub →
        </Link>
      </div>

      {/* Arched Fanned 5-Card Stage (On-Click Only) */}
      <div
        style={{
          position: "relative",
          height: "300px",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
          userSelect: "none",
        }}
      >
        {cards.map((item, idx) => {
          let offset = idx - safeActive;
          const half = Math.floor(cards.length / 2);
          if (offset > half) offset -= cards.length;
          if (offset < -half) offset += cards.length;

          const absOff = Math.abs(offset);
          const isCenter = offset === 0;
          const hasPhoto = Boolean(item.imageUrl && !brokenImages[item.id]);

          const translateX = offset * 215;
          const translateY = absOff * absOff * 18 - (isCenter ? 12 : 0);
          const rotateDeg = offset * 8.5;
          const scale = isCenter ? 1.03 : absOff === 1 ? 0.92 : 0.83;
          const opacity = isCenter ? 1 : absOff === 1 ? 0.78 : 0.45;
          const zIndex = 20 - absOff * 5;

          return (
            <div
              key={item.id}
              onClick={() => setActiveIndex(idx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setActiveIndex(idx);
              }}
              style={{
                position: "absolute",
                width: "225px",
                height: "242px",
                borderRadius: "16px",
                cursor: "pointer",
                transform: `translateX(${translateX}px) translateY(${translateY}px) rotate(${rotateDeg}deg) scale(${scale})`,
                opacity,
                zIndex,
                transition:
                  "transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease, box-shadow 0.35s ease",
                background: hasPhoto ? "#090d16" : "#0b1120",
                border: isCenter
                  ? "1px solid rgba(255, 255, 255, 0.45)"
                  : "1px solid rgba(255, 255, 255, 0.14)",
                boxShadow: isCenter
                  ? "0 24px 52px rgba(0, 0, 0, 0.72)"
                  : "0 12px 26px rgba(0, 0, 0, 0.45)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              {/* Real News Article Photo ONLY (if provided by RSS/CoinGecko News) */}
              {hasPhoto && (
                <>
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      opacity: 0.78,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(180deg, rgba(6,10,18,0.45) 0%, rgba(6,10,18,0.18) 40%, rgba(6,10,18,0.92) 100%)",
                    }}
                  />
                </>
              )}

              {/* Top-left theme label */}
              <div style={{ position: "relative", zIndex: 1, padding: "12px 12px 0" }}>
                <span
                  style={{
                    display: "inline-block",
                    fontSize: "0.68rem",
                    fontWeight: 600,
                    color: "#f8fafc",
                    background: "rgba(9, 13, 24, 0.78)",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    backdropFilter: "blur(6px)",
                    padding: "3px 8px",
                    borderRadius: "6px",
                    maxWidth: "185px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.themeLabel}
                </span>
              </div>

              {/* Clean editorial words when NO photo is available */}
              {!hasPhoto && (
                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    padding: "0 14px",
                    display: "grid",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "0.86rem",
                      fontWeight: 700,
                      color: "#ffffff",
                      lineHeight: 1.35,
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      fontSize: "0.72rem",
                      color: "#94a3b8",
                      lineHeight: 1.4,
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {item.summary}
                  </div>
                </div>
              )}

              {/* Bottom footer / caption on card */}
              <div
                style={{
                  position: "relative",
                  zIndex: 1,
                  padding: "10px 12px 12px",
                }}
              >
                {hasPhoto && (
                  <div
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#ffffff",
                      lineHeight: 1.3,
                      marginBottom: "4px",
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {item.title}
                  </div>
                )}
                <div style={{ fontSize: "0.68rem", color: "#cbd5e1" }}>
                  {item.sourceName}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Centered Active News Detail & Affected Token Pills */}
      <div
        style={{
          maxWidth: "740px",
          margin: "0 auto",
          textAlign: "center",
          display: "grid",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "8px" }}>
          <CatalystBadge tag={activeCard.catalystCategory} />
          {activeCard.affectedTokens.slice(0, 4).map((tok) => {
            const val = tok.change24hPct ?? tok.change7dPct;
            const pos = (val ?? 0) >= 0;
            return (
              <Link
                key={tok.assetId}
                href={`/assets/${tok.assetId}`}
                className="pill tabular"
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  color: "#f8fafc",
                  padding: "4px 10px",
                }}
              >
                <span>{tok.symbol}</span>
                <span style={{ color: val === undefined ? "#94a3b8" : pos ? "#4ade80" : "#f87171" }}>
                  {formatPct(val)}
                </span>
              </Link>
            );
          })}
          {activeCard.affectedTokens.length > 4 && (
            <Link
              href="/news"
              className="pill"
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "var(--muted)",
                padding: "4px 10px",
              }}
            >
              +{activeCard.affectedTokens.length - 4} more
            </Link>
          )}
        </div>

        <div style={{ display: "grid", gap: "6px" }}>
          <div style={{ fontSize: "1rem", fontWeight: 700, color: "#ffffff" }}>
            {activeCard.sourceUrl ? (
              <a href={activeCard.sourceUrl} target="_blank" rel="noreferrer">
                {activeCard.title} ↗
              </a>
            ) : (
              activeCard.title
            )}
          </div>
          <p style={{ fontSize: "0.84rem", color: "#cbd5e1", lineHeight: 1.5 }}>
            {activeCard.impactBrief}
          </p>
          <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
            {activeCard.sourceName} • {new Date(activeCard.occurredAt).toLocaleString()}
          </div>
        </div>

        {/* Vertical Tick Indicator (| | ┃ | |) + Mobile Prev/Next Controls */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "18px",
            marginTop: "6px",
          }}
        >
          <button
            type="button"
            className="btn"
            aria-label="Previous news card"
            onClick={() =>
              setActiveIndex((prev) => (prev - 1 + cards.length) % cards.length)
            }
            style={{ padding: "4px 10px", fontSize: "0.85rem" }}
          >
            ‹
          </button>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-end",
              gap: "16px",
              height: "24px",
            }}
          >
            {cards.map((c, idx) => {
              const isActive = idx === safeActive;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Select news card ${idx + 1}: ${c.title}`}
                  onClick={() => setActiveIndex(idx)}
                  style={{
                    width: isActive ? "3px" : "1.5px",
                    height: isActive ? "22px" : "12px",
                    borderRadius: "2px",
                    border: "none",
                    cursor: "pointer",
                    background: isActive ? "#ffffff" : "rgba(148, 163, 184, 0.45)",
                    transition: "height 0.2s ease, background 0.2s ease",
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          <button
            type="button"
            className="btn"
            aria-label="Next news card"
            onClick={() => setActiveIndex((prev) => (prev + 1) % cards.length)}
            style={{ padding: "4px 10px", fontSize: "0.85rem" }}
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}
