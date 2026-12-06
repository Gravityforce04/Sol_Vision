import type {
  AttributedAnomaly,
  SolanaPortfolioScanResult,
  UpcomingRiskEvent,
  WatchlistAsset,
} from "@cvae/shared";
import type { HeliusSolanaClient } from "./helius.js";

/**
 * Matches a connected Solana wallet's SPL balances against the curated watchlist,
 * active volatility attributions, and upcoming 72h catalyst risks.
 */
export async function scanSolanaWalletCatalysts(params: {
  walletAddress: string;
  helius: HeliusSolanaClient;
  watchlist: WatchlistAsset[];
  recentAttributions: AttributedAnomaly[];
  upcomingRisks: UpcomingRiskEvent[];
}): Promise<SolanaPortfolioScanResult> {
  const balances = await params.helius.getWalletSplBalances(params.walletAddress);
  const mintToAsset = new Map<string, WatchlistAsset>();
  for (const asset of params.watchlist) {
    if (asset.solanaMint) {
      mintToAsset.set(asset.solanaMint, asset);
    }
  }

  const holdings = balances.map((bal) => {
    const matched = mintToAsset.get(bal.mint);
    const latestAnomaly = matched
      ? params.recentAttributions.find((a) => a.anomaly.assetId === matched.id)
      : undefined;
    const upcomingRisksCount = matched
      ? params.upcomingRisks.filter(
          (r) => r.assetIds.includes(matched.id) || r.chain === "solana",
        ).length
      : 0;

    return {
      mint: bal.mint,
      assetId: matched?.id,
      symbol: matched?.symbol ?? bal.mint.slice(0, 6),
      balanceUi: bal.amountUi,
      latestAnomaly,
      upcomingRisksCount,
    };
  });

  const activeCatalystAlerts = holdings.filter((h) => h.latestAnomaly).length;

  return {
    walletAddress: params.walletAddress,
    scannedAt: new Date().toISOString(),
    holdings,
    activeCatalystAlerts,
  };
}
