import type { CoinGeckoClient } from "@cvae/coingecko";
import type { RawCatalystEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

interface SolanaPoolAttributes {
  name?: string;
  reserve_in_usd?: string;
  volume_usd?: { h24?: string };
  price_change_percentage?: { h1?: string; h24?: string };
}

interface SolanaMegafilterResponse {
  data?: Array<{
    id: string;
    attributes?: SolanaPoolAttributes;
  }>;
}

/**
 * Layer B — Category 3: Institutional & Whale Flows
 * Primary sources: CoinGecko Solana Onchain Megafilter (abnormal DEX pool turnover / whale flows)
 * and CoinGecko Public Treasuries context.
 */
export class WhaleFlowProvider implements CatalystProvider {
  readonly name = "whale_flow_provider";

  constructor(private readonly coingecko: CoinGeckoClient) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const events: RawCatalystEvent[] = [];

    try {
      const poolsPayload =
        (await this.coingecko.getSolanaMegafilterPools(1)) as SolanaMegafilterResponse;
      const pools = poolsPayload?.data ?? [];

      for (const pool of pools.slice(0, 15)) {
        const attr = pool.attributes;
        if (!attr) continue;
        const reserveUsd = Number(attr.reserve_in_usd ?? 0);
        const volume24h = Number(attr.volume_usd?.h24 ?? 0);
        const h1Change = Number(attr.price_change_percentage?.h1 ?? 0);

        // Flag high-turnover Solana DEX pools (24h volume > 4x pool TVL & > $5M volume) as whale flow
        if (reserveUsd > 250_000 && volume24h > 5_000_000 && volume24h / reserveUsd >= 4) {
          const turnover = (volume24h / reserveUsd).toFixed(1);
          events.push({
            id: `cg-solana-whale-pool-${pool.id}`,
            category: "WHALE_EXIT",
            sourceType: "coingecko_dex_pool",
            sourceName: "CoinGecko Onchain Solana Pools",
            sourceUrl: "https://www.geckoterminal.com/solana/pools",
            title: `Heavy Solana DEX Whale Flow on ${attr.name ?? pool.id} (${turnover}x TVL turnover)`,
            summary: `Pool ${attr.name ?? pool.id} recorded $${(volume24h / 1e6).toFixed(1)}M 24h volume against $${(reserveUsd / 1e6).toFixed(2)}M TVL (${turnover}x turnover, 1h change ${h1Change >= 0 ? "+" : ""}${h1Change.toFixed(1)}%).`,
            occurredAt: new Date().toISOString(),
            assetIds: ["solana"],
            chain: "solana",
            authorityScore: 0.82,
            metadata: { reserveUsd, volume24h, turnover: Number(turnover) },
          });
        }
      }
    } catch {
      // Non-fatal if onchain megafilter is rate-limited
    }

    return events;
  }
}
