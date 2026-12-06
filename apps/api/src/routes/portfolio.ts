import { Hono } from "hono";
import { scanSolanaWalletCatalysts } from "@cvae/engine";
import { getAppContext } from "../services/context.js";

export const portfolioRoutes = new Hono();

/**
 * GET /api/v1/solana/portfolio/:walletAddress
 * Solana-native Portfolio Catalyst Scanner: inspects SPL balances via Helius RPC
 * and returns active volatility attributions + upcoming catalyst risks for held tokens.
 */
portfolioRoutes.get("/portfolio/:walletAddress", async (c) => {
  const ctx = getAppContext();
  const walletAddress = c.req.param("walletAddress");

  if (!ctx.helius) {
    return c.json(
      {
        error: "Helius Solana RPC is not configured (set HELIUS_API_KEY or SOLANA_RPC_URL).",
      },
      503,
    );
  }

  try {
    const [recentAttributions, upcomingRisks] = await Promise.all([
      ctx.repo.listAttributedAnomalies(100),
      ctx.catalysts.fetchAllUpcomingRisks(),
    ]);

    const result = await scanSolanaWalletCatalysts({
      walletAddress,
      helius: ctx.helius,
      watchlist: ctx.watchlist,
      recentAttributions,
      upcomingRisks,
    });

    return c.json({
      ...result,
      attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    });
  } catch (err) {
    return c.json(
      {
        error: err instanceof Error ? err.message : "Failed to scan Solana wallet",
      },
      400,
    );
  }
});
