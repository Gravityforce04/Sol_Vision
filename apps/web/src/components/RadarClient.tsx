"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { UpcomingRiskEvent } from "@cvae/shared";
import { CatalystBadge } from "./CatalystBadge";
import { fetchApi, type UpcomingRadarResponse } from "../lib/api-client";

const SEVERITY_COLORS: Record<UpcomingRiskEvent["severity"], string> = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#22c55e",
};

export function RadarClient() {
  const [chainFilter, setChainFilter] = useState<"all" | "solana" | "global">("all");
  const [events, setEvents] = useState<UpcomingRiskEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = chainFilter === "all" ? "" : `?chain=${chainFilter}`;
      const res = await fetchApi<UpcomingRadarResponse>(`/api/v1/radar/upcoming${qs}`);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Risk Radar");
    } finally {
      setLoading(false);
    }
  }, [chainFilter]);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  const epochEvent = events.find((e) => e.id.startsWith("solana-epoch-"));
  const epochPctMatch = epochEvent?.summary.match(/(\d+(?:\.\d+)?)%/);
  const epochPct = epochPctMatch ? Number(epochPctMatch[1]) : null;

  return (
    <div style={{ display: "grid", gap: "20px" }}>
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
            72-Hour Forward Catalyst Risk Radar
          </h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", maxWidth: "740px" }}>
            Forward-looking calendar combining live Solana Epoch stake unlock boundaries (Helius
            RPC), DeFiLlama vesting cliffs, Solana protocol upgrades (Alpenglow / Firedancer), and
            macro policy dates.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          {(["all", "solana", "global"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              className={`tab ${chainFilter === ch ? "active" : ""}`}
              onClick={() => setChainFilter(ch)}
            >
              {ch === "all" ? "All Chains" : ch === "solana" ? "Solana" : "Global Macro"}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div
          className="panel"
          style={{ borderColor: "#7f1d1d", background: "#1c0d12", color: "#fecaca" }}
        >
          {error}
        </div>
      )}

      {/* Live Solana Epoch Countdown Hero */}
      {epochEvent && (
        <section
          className="panel"
          style={{
            background: "linear-gradient(135deg, #0d1629 0%, #151029 100%)",
            borderColor: "#4c1d95",
            display: "grid",
            gap: "12px",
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
              <CatalystBadge tag="UNSTAKE_PRESSURE" />
              <strong style={{ fontSize: "1.05rem" }}>{epochEvent.title}</strong>
            </div>
            <span
              className="pill tabular"
              style={{
                background: "rgba(249,115,22,0.18)",
                border: "1px solid rgba(249,115,22,0.5)",
                color: "#fed7aa",
              }}
            >
              ~{epochEvent.hoursUntil}h until epoch unlock
            </span>
          </div>

          <p style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>{epochEvent.summary}</p>

          {epochPct !== null && (
            <div style={{ display: "grid", gap: "6px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.76rem",
                  color: "var(--muted)",
                }}
              >
                <span>Epoch Progress</span>
                <span className="tabular">{epochPct.toFixed(1)}%</span>
              </div>
              <div
                style={{
                  height: "10px",
                  borderRadius: "999px",
                  background: "#070b14",
                  border: "1px solid var(--border)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, epochPct)}%`,
                    height: "100%",
                    background: "linear-gradient(90deg, #9945FF, #14F195)",
                  }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Upcoming Risk Events List */}
      <section className="panel" style={{ display: "grid", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "1.02rem", fontWeight: 700 }}>
            Scheduled Catalyst Events ({events.length})
          </h2>
          <button type="button" className="btn" onClick={() => void loadRadar()} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh Radar"}
          </button>
        </div>

        {loading && events.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
            Loading live Solana Epoch &amp; upcoming catalysts...
          </p>
        ) : events.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
            No upcoming catalyst events found for this filter.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {events.map((ev) => {
              const sevColor = SEVERITY_COLORS[ev.severity];
              return (
                <div
                  key={ev.id}
                  style={{
                    background: "#090f1d",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "14px",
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
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <CatalystBadge tag={ev.category} />
                      <span
                        className="pill"
                        style={{
                          background: `${sevColor}22`,
                          border: `1px solid ${sevColor}66`,
                          color: "#f8fafc",
                          textTransform: "uppercase",
                        }}
                      >
                        {ev.severity}
                      </span>
                      <strong style={{ fontSize: "0.95rem" }}>{ev.title}</strong>
                    </div>

                    <span className="tabular" style={{ fontSize: "0.82rem", color: "#93c5fd", fontWeight: 600 }}>
                      in {ev.hoursUntil}h • {new Date(ev.scheduledAt).toLocaleString()}
                    </span>
                  </div>

                  <p style={{ fontSize: "0.85rem", color: "#cbd5e1" }}>{ev.summary}</p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "8px",
                      fontSize: "0.76rem",
                      color: "var(--muted)",
                    }}
                  >
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <span>Impacted:</span>
                      {ev.assetIds.length === 0 ? (
                        <span>Broad Market ({ev.chain})</span>
                      ) : (
                        ev.assetIds.map((aid) => (
                          <Link
                            key={aid}
                            href={`/assets/${aid}`}
                            style={{ color: "#60a5fa", textDecoration: "underline" }}
                          >
                            {aid}
                          </Link>
                        ))
                      )}
                    </div>

                    {ev.sourceUrl ? (
                      <a
                        href={ev.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "#93c5fd", textDecoration: "underline" }}
                      >
                        Source: {ev.sourceName} ↗
                      </a>
                    ) : (
                      <span>Source: {ev.sourceName}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
