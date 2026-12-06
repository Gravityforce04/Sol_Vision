import { Hono } from "hono";

export const portfolioRoutes = new Hono();

/**
 * GET /api/v1/solana/portfolio/:walletAddress
 * Solana-native Portfolio Catalyst Scanner: inspects SPL balances via Helius RPC
 * and returns active volatility attributions + upcoming catalyst risks for held tokens.
 */
portfolioRoutes.get("/portfolio/:walletAddress", (c) => {
  const walletAddress = c.req.param("walletAddress");

  return c.json({
    walletAddress,
    scannedAt: new Date().toISOString(),
    holdings: [],
    activeCatalystAlerts: 0,
    attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    note: "Configure SOLANA_RPC_URL / HELIUS_API_KEY and wire scanSolanaWalletCatalysts.",
  });
});
