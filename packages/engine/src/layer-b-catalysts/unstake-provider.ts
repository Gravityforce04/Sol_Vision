import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { HeliusSolanaClient } from "../solana/helius.js";
import type { CatalystProvider } from "./types.js";

export interface DefiTvlSummary {
  latestTvlUsd: number;
  tvl7dAgoUsd: number;
  change7dPct: number;
  updatedAt: string;
}

let cachedTvl: { value: DefiTvlSummary; expiresAt: number } | null = null;

/**
 * Fetches total DeFi TVL history from DeFiLlama (15-min memory cache + 4.5s timeout).
 */
export async function fetchDefiTvlSummary(
  defillamaBaseUrl = "https://api.llama.fi",
): Promise<DefiTvlSummary | null> {
  if (cachedTvl && Date.now() < cachedTvl.expiresAt) {
    return cachedTvl.value;
  }
  try {
    const res = await fetch(`${defillamaBaseUrl}/v2/historicalChainTvl`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const series = (await res.json()) as Array<{ date: number; tvl: number }>;
    if (series.length < 8) return null;

    const latest = series[series.length - 1]!;
    const weekAgo = series[series.length - 8]!;
    if (weekAgo.tvl <= 0) return null;

    const change7dPct = Number(
      (((latest.tvl - weekAgo.tvl) / weekAgo.tvl) * 100).toFixed(2),
    );

    const summary: DefiTvlSummary = {
      latestTvlUsd: latest.tvl,
      tvl7dAgoUsd: weekAgo.tvl,
      change7dPct,
      updatedAt: new Date(latest.date * 1000).toISOString(),
    };
    cachedTvl = { value: summary, expiresAt: Date.now() + 15 * 60 * 1000 };
    return summary;
  } catch {
    return cachedTvl?.value ?? null;
  }
}

/**
 * Layer B — Category 2: Unstake & Liquidity Exits
 * Primary sources: Helius Solana Epoch boundary tracking, DeFiLlama Total TVL 7d drawdown monitor,
 * and DeFiLlama Unlocks 72h cliff feed.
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

    // Detect broad DeFi TVL & liquidity contraction (>= 5% drop over 7 days)
    const tvl = await fetchDefiTvlSummary(this.defillamaBaseUrl);
    if (tvl && tvl.change7dPct <= -5) {
      events.push({
        id: `defillama-tvl-drain-${tvl.updatedAt.slice(0, 10)}`,
        category: "UNSTAKE_PRESSURE",
        sourceType: "defillama_unlocks",
        sourceName: "DeFiLlama TVL Monitor",
        sourceUrl: "https://defillama.com",
        title: `Broad DeFi TVL & Liquidity Contraction (${tvl.change7dPct}% in 7d)`,
        summary: `Total on-chain DeFi TVL dropped ${tvl.change7dPct}% over the past 7 days to $${(tvl.latestTvlUsd / 1e9).toFixed(2)}B, signaling systemic liquidity exits across DeFi and L1 collateral.`,
        occurredAt: new Date().toISOString(),
        assetIds: [
          "bitcoin",
          "ethereum",
          "solana",
          "jupiter-exchange-solana",
          "kamino",
          "drift-protocol",
          "raydium",
        ],
        chain: "global",
        authorityScore: 0.91,
        metadata: { latestTvlUsd: tvl.latestTvlUsd, change7dPct: tvl.change7dPct },
      });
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

    try {
      const res = await fetch(`${this.defillamaBaseUrl}/emissions`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const list = (await res.json()) as Array<{
          name?: string;
          nextEvent?: { date?: number };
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
      // Optional feed
    }

    return risks;
  }
}
