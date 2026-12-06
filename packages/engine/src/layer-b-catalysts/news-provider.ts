import type { CoinGeckoClient } from "@cvae/coingecko";
import type { RawCatalystEvent, WatchlistAsset } from "@cvae/shared";
import { classifyNewsTheme } from "./themes.js";
import type { CatalystProvider } from "./types.js";

export interface NewsShockProviderConfig {
  coingecko: CoinGeckoClient;
  watchlist?: WatchlistAsset[];
  cryptopanicApiKey?: string;
  enableRss?: boolean;
  coingeckoNewsPages?: number;
}

const RSS_FEEDS = [
  { name: "The Block", url: "https://www.theblock.co/rss.xml", authority: 0.88 },
  { name: "Decrypt", url: "https://decrypt.co/feed", authority: 0.82 },
  { name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", authority: 0.86 },
] as const;

/**
 * Matches free-text news headlines/summaries against our 30-asset watchlist
 * AND macro narrative themes (Quantum/ECC/RSA, AI/NVDA, DeFi TVL drain, Macro FOMC).
 */
export function matchEntitiesInText(
  text: string,
  watchlist: WatchlistAsset[],
): { assetIds: string[]; chain: string; themeId: string; themeLabel: string } {
  const classified = classifyNewsTheme(text, watchlist);
  return {
    assetIds: classified.assetIds,
    chain: classified.chain,
    themeId: classified.themeId,
    themeLabel: classified.themeLabel,
  };
}

function parseRssItems(xml: string): Array<{
  title: string;
  link?: string;
  description: string;
  pubDate: string;
}> {
  const items: Array<{
    title: string;
    link?: string;
    description: string;
    pubDate: string;
  }> = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const match of itemMatches) {
    const block = match[1] ?? "";
    const extract = (tag: string): string => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      return (m?.[1] ?? "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    };
    const title = extract("title");
    if (!title) continue;
    items.push({
      title,
      link: extract("link") || undefined,
      description: extract("description") || title,
      pubDate: extract("pubDate") || new Date().toISOString(),
    });
    if (items.length >= 15) break;
  }
  return items;
}

/**
 * Layer B — Category 1: News & Macro Shock
 * Primary sources: Multi-page CoinGecko News (pages 1..3), CryptoPanic API (optional),
 * and RSS feeds (The Block, Decrypt, CoinDesk) enriched with thematic narrative tagging.
 */
export class NewsShockProvider implements CatalystProvider {
  readonly name = "news_shock_provider";
  private readonly coingecko: CoinGeckoClient;
  private readonly watchlist: WatchlistAsset[];
  private readonly cryptopanicApiKey?: string;
  private readonly enableRss: boolean;
  private readonly coingeckoNewsPages: number;

  constructor(config: NewsShockProviderConfig | CoinGeckoClient) {
    if ("getNews" in config) {
      this.coingecko = config;
      this.watchlist = [];
      this.enableRss = false;
      this.coingeckoNewsPages = 3;
    } else {
      this.coingecko = config.coingecko;
      this.watchlist = config.watchlist ?? [];
      this.cryptopanicApiKey = config.cryptopanicApiKey;
      this.enableRss = config.enableRss ?? true;
      this.coingeckoNewsPages = config.coingeckoNewsPages ?? 3;
    }
  }

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const [cgNews, cpNews, rssNews] = await Promise.all([
      this.fetchCoinGeckoNews().catch(() => []),
      this.fetchCryptoPanicNews().catch(() => []),
      this.enableRss ? this.fetchRssFeeds().catch(() => []) : Promise.resolve([]),
    ]);

    return [...cgNews, ...cpNews, ...rssNews];
  }

  private async fetchCoinGeckoNews(): Promise<RawCatalystEvent[]> {
    const items = await this.coingecko.getNewsMultiPage(this.coingeckoNewsPages);

    return items.map((item) => {
      const combined = `${item.title} ${item.description ?? ""}`;
      const classified = classifyNewsTheme(combined, this.watchlist);
      return {
        id: `cg-news-${item.id}`,
        category: "NEWS_SHOCK",
        sourceType: "coingecko_news",
        sourceName: item.news_site || "CoinGecko News",
        sourceUrl: item.url,
        title: item.title,
        summary: (item.description || item.title).slice(0, 420),
        occurredAt: new Date(item.created_at * 1000).toISOString(),
        assetIds: classified.assetIds,
        chain: classified.chain,
        authorityScore: 0.88,
        metadata: {
          themeId: classified.themeId,
          themeLabel: classified.themeLabel,
        },
      };
    });
  }

  private async fetchCryptoPanicNews(): Promise<RawCatalystEvent[]> {
    if (!this.cryptopanicApiKey) return [];
    const url = `https://cryptopanic.com/api/v1/posts/?auth_token=${encodeURIComponent(this.cryptopanicApiKey)}&public=true&kind=news`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      results?: Array<{
        id: number;
        title: string;
        url: string;
        published_at: string;
        source?: { title?: string };
      }>;
    };

    return (payload.results ?? []).slice(0, 20).map((post) => {
      const classified = classifyNewsTheme(post.title, this.watchlist);
      return {
        id: `cp-news-${post.id}`,
        category: "NEWS_SHOCK",
        sourceType: "cryptopanic",
        sourceName: post.source?.title ?? "CryptoPanic",
        sourceUrl: post.url,
        title: post.title,
        summary: post.title,
        occurredAt: post.published_at,
        assetIds: classified.assetIds,
        chain: classified.chain,
        authorityScore: 0.78,
        metadata: {
          themeId: classified.themeId,
          themeLabel: classified.themeLabel,
        },
      };
    });
  }

  private async fetchRssFeeds(): Promise<RawCatalystEvent[]> {
    const all: RawCatalystEvent[] = [];
    for (const feed of RSS_FEEDS) {
      try {
        const res = await fetch(feed.url, {
          headers: { "User-Agent": "CVAE-Hackathon-Bot/1.0" },
        });
        if (!res.ok) continue;
        const xml = await res.text();
        for (const item of parseRssItems(xml)) {
          const parsedDate = Date.parse(item.pubDate);
          const occurredAt = Number.isNaN(parsedDate)
            ? new Date().toISOString()
            : new Date(parsedDate).toISOString();
          const classified = classifyNewsTheme(
            `${item.title} ${item.description}`,
            this.watchlist,
          );
          all.push({
            id: `rss-${feed.name.toLowerCase().replace(/\s+/g, "-")}-${Buffer.from(item.title).toString("base64url").slice(0, 18)}`,
            category: "NEWS_SHOCK",
            sourceType: "rss",
            sourceName: feed.name,
            sourceUrl: item.link,
            title: item.title,
            summary: item.description.slice(0, 380),
            occurredAt,
            assetIds: classified.assetIds,
            chain: classified.chain,
            authorityScore: feed.authority,
            metadata: {
              themeId: classified.themeId,
              themeLabel: classified.themeLabel,
            },
          });
        }
      } catch {
        // Ignore transient RSS feed errors
      }
    }
    return all;
  }
}
