import { Hono } from "hono";
import { getAppContext } from "../services/context.js";

export const radarRoutes = new Hono();

/**
 * GET /api/v1/radar/upcoming
 * Standout Upgrade #3: Forward-Looking 72h Catalyst Risk Radar
 * (Solana Epoch unstake boundaries via Helius, DeFiLlama unlocks, protocol upgrades, FOMC/macro dates).
 */
radarRoutes.get("/upcoming", async (c) => {
  const ctx = getAppContext();
  const chain = c.req.query("chain");
  const allEvents = await ctx.catalysts.fetchAllUpcomingRisks();
  const events = chain
    ? allEvents.filter((e) => e.chain === chain || e.chain === "global")
    : allEvents;

  return c.json({
    attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    count: events.length,
    events,
  });
});
