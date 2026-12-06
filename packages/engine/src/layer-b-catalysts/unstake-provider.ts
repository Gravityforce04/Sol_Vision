import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { HeliusSolanaClient } from "../solana/helius.js";
import type { CatalystProvider } from "./types.js";

/**
 * Layer B — Category 2: Unstake & Liquidity Exits
 * Primary sources: Helius Solana Epoch stake deactivation queues, DeFiLlama Unlocks, CoinGecko DEX pools.
 */
export class UnstakeLiquidityProvider implements CatalystProvider {
  readonly name = "unstake_liquidity_provider";

  constructor(private readonly helius?: HeliusSolanaClient) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    // TODO(Day 3): Integrate DeFiLlama Unlocks API + CoinGecko DEX Pool Liquidity drops (>20% TVL exit)
    // and historical Solana epoch boundary deactivation snapshots.
    return [];
  }

  async fetchUpcomingRisks(): Promise<UpcomingRiskEvent[]> {
    if (!this.helius) return [];

    const epoch = await this.helius.getEpochSummary();
    return [
      {
        id: `solana-epoch-${epoch.epoch}-end`,
        title: `Solana Epoch ${epoch.epoch} Boundary & Stake Unlock Window`,
        summary: `Epoch ${epoch.epoch} is ${epoch.progressPct}% complete (~${epoch.estimatedHoursRemaining}h remaining). Deactivating SOL stake accounts unlock at the epoch boundary.`,
        category: "UNSTAKE_PRESSURE",
        chain: "solana",
        assetIds: ["solana", "jito-staked-sol", "marinade-staked-sol"],
        scheduledAt: epoch.estimatedEpochEndIso,
        hoursUntil: epoch.estimatedHoursRemaining,
        severity: epoch.estimatedHoursRemaining <= 12 ? "high" : "medium",
        sourceName: "Helius Solana RPC (getEpochInfo)",
        sourceUrl: "https://explorer.solana.com",
      },
    ];
  }
}
