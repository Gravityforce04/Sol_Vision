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

interface PublicTreasuryResponse {
  total_holdings?: number;
  total_value_usd?: number;
  market_cap_dominance?: number;
  companies?: Array<{
    name: string;
    symbol: string;
    total_holdings: number;
    total_current_value_usd: number;
  }>;
}

/**
 * Layer B — Category 3: Institutional & Whale Flows
 * Primary sources:
 * 1. CoinGecko Solana Onchain Megafilter (abnormal DEX pool turnover / whale flows)
 * 2. CoinGecko Public Treasuries (institutional BTC & ETH corporate treasury positioning)
 */
export class WhaleFlowProvider implements CatalystProvider {
  readonly name = "whale_flow_provider";

  constructor(private readonly coingecko: CoinGeckoClient) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const events: RawCatalystEvent[] = [];

    // 1. CoinGecko Solana Onchain Megafilter — high-volume whale DEX pools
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

        if (
          reserveUsd > 100_000 &&
          volume24h > 2_000_000 &&
          volume24h / reserveUsd >= 2.0
        ) {
          const turnover = (volume24h / reserveUsd).toFixed(1);
          events.push({
            id: `cg-solana-whale-pool-${pool.id}`,
            category: "WHALE_EXIT",
            sourceType: "coingecko_dex_pool",
            sourceName: "CoinGecko Onchain Solana Pools",
            sourceUrl: "https://www.geckoterminal.com/solana/pools",
            title: `Solana Whale DEX Flow on ${attr.name ?? pool.id} (${turnover}x TVL turnover)`,
            summary: `Pool ${attr.name ?? pool.id} recorded $${(volume24h / 1e6).toFixed(1)}M 24h volume against $${(reserveUsd / 1e6).toFixed(2)}M TVL (${turnover}x turnover, 1h change ${h1Change >= 0 ? "+" : ""}${h1Change.toFixed(1)}%).`,
            occurredAt: new Date().toISOString(),
            assetIds: ["solana", "jupiter-exchange-solana", "raydium"],
            chain: "solana",
            authorityScore: 0.84,
            metadata: { reserveUsd, volume24h, turnover: Number(turnover) },
          });
        }
      }
    } catch {
      // Non-fatal if onchain megafilter is rate-limited
    }

    // 2. CoinGecko Public Treasuries (Institutional BTC & ETH holdings)
    for (const coin of ["bitcoin", "ethereum"] as const) {
      try {
        const treasury = (await this.coingecko.getPublicTreasury(
          coin,
        )) as PublicTreasuryResponse;
        const top = treasury.companies?.[0];
        if (treasury.total_holdings && treasury.total_value_usd) {
          const sym = coin === "bitcoin" ? "BTC" : "ETH";
          events.push({
            id: `cg-public-treasury-${coin}`,
            category: "WHALE_EXIT",
            sourceType: "coingecko_treasury",
            sourceName: "CoinGecko Public Treasuries",
            sourceUrl: `https://www.coingecko.com/en/treasuries/${coin}`,
            title: `Institutional ${sym} Public Treasuries Hold ${Math.round(treasury.total_holdings).toLocaleString()} ${sym} ($${(treasury.total_value_usd / 1e9).toFixed(2)}B)`,
            summary: `Tracked public companies control ${treasury.market_cap_dominance?.toFixed(2) ?? "—"}% of ${sym} supply${top ? `, led by ${top.name} (${Math.round(top.total_holdings).toLocaleString()} ${sym})` : ""}.`,
            occurredAt: new Date().toISOString(),
            assetIds: [coin, "solana"],
            chain: coin,
            authorityScore: 0.86,
          });
        }
      } catch {
        // Non-fatal
      }
    }

    return events;
  }
}
