import { Hono } from "hono";
import type { UpcomingRiskEvent } from "@cvae/shared";
import { getAppContext } from "../services/context.js";

export const radarRoutes = new Hono();

const RADAR_TTL_MS = 5 * 60 * 1000;
let radarCache: { events: UpcomingRiskEvent[]; cachedAt: number } | null = null;
let radarInflight: Promise<UpcomingRiskEvent[]> | null = null;

async function refreshRadar(): Promise<UpcomingRiskEvent[]> {
  const ctx = getAppContext();
  const events = await ctx.catalysts.fetchAllUpcomingRisks().catch(() => []);
  radarCache = { events, cachedAt: Date.now() };
  return events;
}

/**
 * GET /api/v1/radar/upcoming
 * Cached with 5-minute SWR so Risk Radar loads instantaneously.
 */
radarRoutes.get("/upcoming", async (c) => {
  const chain = c.req.query("chain");

  let allEvents: UpcomingRiskEvent[];
  if (radarCache) {
    allEvents = radarCache.events;
    if (Date.now() - radarCache.cachedAt > RADAR_TTL_MS && !radarInflight) {
      radarInflight = refreshRadar().finally(() => {
        radarInflight = null;
      });
    }
  } else {
    if (!radarInflight) {
      radarInflight = refreshRadar().finally(() => {
        radarInflight = null;
      });
    }
    allEvents = await radarInflight;
  }

  const events = chain
    ? allEvents.filter((e) => e.chain === chain || e.chain === "global")
    : allEvents;

  return c.json({
    attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    count: events.length,
    events,
  });
});
