import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { HeliusSolanaClient } from "../solana/helius.js";
import type { CatalystProvider } from "./types.js";

/**
 * Layer B — Category 2: Unstake & Liquidity Exits
 * Primary sources: Helius Solana Epoch boundary tracking, DeFiLlama Unlocks API,
 * and Solana stake deactivation risk alerts.
 */
export class UnstakeLiquidityProvider implements CatalystProvider {
  readonly name = "unstake_liquidity_provider";

  constructor(
    private readonly helius?: HeliusSolanaClient,
    private readonly defillamaBaseUrl = "https://api.llama.fi",
  ) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const events: RawCatalystEvent[] = [];

    if (this.helius) {
      try {
        const epoch = await this.helius.getEpochSummary();
        // Flag active epoch-transition unstake pressure when within 6h of boundary or first 2h after rollover
        if (epoch.estimatedHoursRemaining <= 6 || epoch.progressPct <= 4) {
          events.push({
            id: `solana-epoch-${epoch.epoch}-unstake-window`,
            category: "UNSTAKE_PRESSURE",
            sourceType: "helius_epoch_unstake",
            sourceName: "Helius Solana RPC",
            sourceUrl: "https://explorer.solana.com",
            title: `Solana Epoch ${epoch.epoch} Unstake Transition Window (${epoch.progressPct}% complete)`,
            summary: `Solana Epoch ${epoch.epoch} is at ${epoch.progressPct}% (${epoch.estimatedHoursRemaining}h until boundary). Deactivating validator stake accounts unlock around epoch boundaries, often creating SOL & LST liquidity pressure.`,
            occurredAt: new Date().toISOString(),
            assetIds: ["solana", "jito-staked-sol", "marinade-staked-sol", "jito-governance-token"],
            chain: "solana",
            authorityScore: 0.9,
            metadata: { epoch: epoch.epoch, progressPct: epoch.progressPct },
          });
        }
      } catch {
        // Ignore RPC error
      }
    }

    return events;
  }

  async fetchUpcomingRisks(): Promise<UpcomingRiskEvent[]> {
    const risks: UpcomingRiskEvent[] = [];

    if (this.helius) {
      try {
        const epoch = await this.helius.getEpochSummary();
        risks.push({
          id: `solana-epoch-${epoch.epoch}-end`,
          title: `Solana Epoch ${epoch.epoch} Boundary & Stake Unlock Window`,
          summary: `Epoch ${epoch.epoch} is ${epoch.progressPct}% complete (~${epoch.estimatedHoursRemaining}h remaining). Deactivating SOL stake accounts become liquid at the epoch boundary.`,
          category: "UNSTAKE_PRESSURE",
          chain: "solana",
          assetIds: ["solana", "jito-staked-sol", "marinade-staked-sol"],
          scheduledAt: epoch.estimatedEpochEndIso,
          hoursUntil: epoch.estimatedHoursRemaining,
          severity: epoch.estimatedHoursRemaining <= 12 ? "high" : "medium",
          sourceName: "Helius Solana RPC (getEpochInfo)",
          sourceUrl: "https://explorer.solana.com",
        });
      } catch {
        // Ignore RPC error
      }
    }

    // Best-effort DeFiLlama token unlocks check for upcoming 72h cliffs
    try {
      const res = await fetch(`${this.defillamaBaseUrl}/emissions`, {
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const list = (await res.json()) as Array<{
          name?: string;
          token?: string;
          nextEvent?: { date?: number; toUnlock?: number };
          mcap?: number;
        }>;
        const nowSec = Math.floor(Date.now() / 1000);
        const horizonSec = nowSec + 72 * 3600;
        for (const item of list) {
          const dt = item.nextEvent?.date;
          if (!dt || dt < nowSec || dt > horizonSec) continue;
          const hoursUntil = Number(((dt - nowSec) / 3600).toFixed(1));
          const name = item.name ?? "Token";
          risks.push({
            id: `defillama-unlock-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${dt}`,
            title: `${name} Scheduled Token Unlock Cliff`,
            summary: `DeFiLlama tracks an upcoming vesting unlock for ${name} in ~${hoursUntil}h.`,
            category: "UNSTAKE_PRESSURE",
            chain: "global",
            assetIds: [],
            scheduledAt: new Date(dt * 1000).toISOString(),
            hoursUntil,
            severity: hoursUntil <= 24 ? "high" : "medium",
            sourceName: "DeFiLlama Unlocks",
            sourceUrl: "https://defillama.com/unlocks",
          });
          if (risks.length >= 12) break;
        }
      }
    } catch {
      // Optional feed — ignore failures
    }

    return risks;
  }
}
