import type { CoinGeckoClient } from "@cvae/coingecko";
import type { RawCatalystEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

/**
 * Layer B — Category 1: News & Macro Shock
 * Primary sources: CoinGecko News / AI Coin Insights, CryptoPanic API, RSS aggregators.
 */
export class NewsShockProvider implements CatalystProvider {
  readonly name = "news_shock_provider";

  constructor(private readonly coingecko: CoinGeckoClient) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const response = await this.coingecko.getNews(1);
    const items = response.data ?? [];

    return items.map((item) => ({
      id: `cg-news-${item.id}`,
      category: "NEWS_SHOCK",
      sourceType: "coingecko_news",
      sourceName: item.news_site || "CoinGecko News",
      sourceUrl: item.url,
      title: item.title,
      summary: item.description || item.title,
      occurredAt: new Date(item.created_at * 1000).toISOString(),
      assetIds: [], // TODO: Entity-match against watchlist symbols/names
      chain: "global",
      authorityScore: 0.8,
    }));
  }
}
