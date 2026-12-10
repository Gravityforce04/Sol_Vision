import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  AnomalyEvent,
  AttributedAnomaly,
  RawCatalystEvent,
  WatchlistAsset,
} from "@cvae/shared";
import { matchEntitiesInText } from "../layer-b-catalysts/news-provider.js";
import { deduplicateCatalystEvents } from "../layer-b-catalysts/aggregator.js";
import {
  evaluateRwaDepeg,
  getRwaMarketSession,
} from "../layer-a-volatility/rwa-market-hours.js";
import { attributeVolatilityAnomaly } from "./attributor.js";
import { calculateDeterministicConfidence } from "./confidence.js";
import { deduplicateAttributedAnomalies } from "./dedup.js";
import { detectCrossAssetDecouplings } from "./decoupling.js";
import { computeVolatilityDna } from "./dna.js";

const MINI_WATCHLIST: WatchlistAsset[] = [
  {
    id: "solana",
    symbol: "SOL",
    name: "Solana",
    category: "solana_token",
    sector: "L1",
    chain: "solana",
    coingeckoId: "solana",
    benchmarkId: "bitcoin",
  },
  {
    id: "bitcoin",
    symbol: "BTC",
    name: "Bitcoin",
    category: "major_crypto",
    sector: "L1",
    chain: "bitcoin",
    coingeckoId: "bitcoin",
    benchmarkId: "bitcoin",
  },
  {
    id: "zcash",
    symbol: "ZEC",
    name: "Zcash",
    category: "major_crypto",
    sector: "Privacy",
    chain: "zcash",
    coingeckoId: "zcash",
    benchmarkId: "bitcoin",
  },
  {
    id: "pax-gold",
    symbol: "PAXG",
    name: "PAX Gold",
    category: "tokenized_rwa",
    sector: "Tokenized Commodity",
    chain: "solana",
    coingeckoId: "pax-gold",
    benchmarkId: "pax-gold",
  },
];

function makeAnomaly(overrides: Partial<AnomalyEvent>): AnomalyEvent {
  return {
    id: "solana-1h-1765000000000",
    assetId: "solana",
    symbol: "SOL",
    window: "1h",
    detectedAt: new Date(1765000000000).toISOString(),
    timestampMs: 1765000000000,
    direction: "up",
    priceUsd: 210,
    returnPct: 7.4,
    zScore: 3.4,
    realizedVolatilityPct: 14.2,
    volumeRatioVs7dMa: 3.6,
    severity: "high",
    triggerReason: "both",
    divergence: {
      benchmarkId: "bitcoin",
      benchmarkReturnPct: 0.3,
      estimatedBeta: 1.1,
      expectedReturnPct: 0.33,
      residualReturnPct: 7.07,
      residualZScore: 3.1,
      isIdiosyncratic: true,
    },
    ...overrides,
  };
}

describe("Layer B & C: Entity Matching, Attribution, Decoupling Radar & DNA", () => {
  it("matches watchlist tickers, names, and macro keywords in news text", () => {
    const res = matchEntitiesInText(
      "Quantum cryptography FUD hits $BTC while Zcash rallies ahead of FOMC",
      MINI_WATCHLIST,
    );
    assert.ok(res.assetIds.includes("bitcoin"));
    assert.ok(res.assetIds.includes("zcash"));
    assert.equal(res.chain, "global");
    assert.equal(res.themeId, "quantum_cryptography");
  });

  it("maps elliptic curve & RSA encryption threat headlines to BTC, ETH, SOL, ZEC, PAXG, NVDAx", () => {
    const res = matchEntitiesInText(
      "Researchers warn of accelerated timeline for breaking elliptic curve and RSA encryption",
      MINI_WATCHLIST,
    );
    assert.equal(res.themeId, "quantum_cryptography");
    assert.ok(res.assetIds.includes("bitcoin"));
    assert.ok(res.assetIds.includes("solana"));
    assert.ok(res.assetIds.includes("zcash"));
    assert.ok(res.assetIds.includes("pax-gold"));
  });

  it("enforces anti-hallucination MARKET_BETA and UNATTRIBUTED fallbacks", async () => {
    const betaAnomaly = makeAnomaly({
      divergence: {
        benchmarkId: "bitcoin",
        benchmarkReturnPct: -5.2,
        estimatedBeta: 1.0,
        expectedReturnPct: -5.2,
        residualReturnPct: -0.2,
        residualZScore: -0.3,
        isIdiosyncratic: false,
      },
      direction: "down",
      returnPct: -5.4,
    });

    const betaAttr = await attributeVolatilityAnomaly({
      anomaly: betaAnomaly,
      chain: "solana",
      catalystEvents: [],
    });
    assert.equal(betaAttr.primaryCatalystTag, "MARKET_BETA");
    assert.equal(betaAttr.isMarketBeta, true);

    const unattributed = await attributeVolatilityAnomaly({
      anomaly: makeAnomaly({}),
      chain: "solana",
      catalystEvents: [],
    });
    assert.equal(unattributed.primaryCatalystTag, "UNATTRIBUTED");
    assert.ok(unattributed.confidenceScore <= 45);
  });

  it("validates structured JSON from LlmAdapter and maps supporting source links", async () => {
    const catalyst: RawCatalystEvent = {
      id: "gh-firedancer-1",
      category: "CHAIN_UPGRADE",
      sourceType: "github_release",
      sourceName: "GitHub (firedancer-io/firedancer)",
      sourceUrl: "https://github.com/firedancer-io/firedancer/releases",
      title: "Solana Firedancer Mainnet Release",
      summary: "Major validator throughput upgrade deployed.",
      occurredAt: new Date(1765000000000 - 20 * 60_000).toISOString(),
      assetIds: ["solana"],
      chain: "solana",
      authorityScore: 0.92,
    };

    const mockLlm = {
      modelName: "gemini-3.5-flash-lite-mock",
      async generateJson() {
        return {
          primaryCatalystTag: "CHAIN_UPGRADE",
          secondaryTags: [],
          confidenceScore: 91,
          explanation:
            "SOL jumped +7.4% within 20 minutes of the Firedancer mainnet validator release.",
          supportingEventIds: ["gh-firedancer-1"],
        };
      },
    };

    const result = await attributeVolatilityAnomaly({
      anomaly: makeAnomaly({}),
      chain: "solana",
      catalystEvents: [catalyst],
      llm: mockLlm,
    });

    assert.equal(result.primaryCatalystTag, "CHAIN_UPGRADE");
    // Deterministic confidence replaces LLM-guessed 91: Tier 1 (35) + <=30m (25) + signal (23) + exact asset (15) = 98
    assert.ok(result.confidenceScore >= 85 && result.confidenceScore <= 100);
    assert.ok(result.confidenceBreakdown);
    assert.equal(result.confidenceBreakdown.sourceAuthority, 35);
    assert.equal(result.confidenceBreakdown.temporalProximity, 25);
    assert.equal(result.sources.length, 1);
    assert.equal(result.modelUsed, "gemini-3.5-flash-lite-mock");
  });

  it("detects Cross-Asset Decoupling rotations (winners vs losers in the same window)", () => {
    const ts = Date.now() - 30 * 60_000;
    const btcDown: AttributedAnomaly = {
      anomaly: makeAnomaly({
        id: "btc-down",
        assetId: "bitcoin",
        symbol: "BTC",
        timestampMs: ts,
        detectedAt: new Date(ts).toISOString(),
        direction: "down",
        returnPct: -8.2,
        zScore: -3.5,
      }),
      attribution: {
        eventId: "btc-down",
        assetId: "bitcoin",
        symbol: "BTC",
        primaryCatalystTag: "NEWS_SHOCK",
        secondaryTags: [],
        confidenceScore: 89,
        explanation: "Quantum security headline triggered broad BTC selloff.",
        isMarketBeta: false,
        sources: [],
        modelUsed: "gemini-3.5-flash-lite",
        attributedAt: new Date(ts).toISOString(),
      },
    };

    const zecUp: AttributedAnomaly = {
      anomaly: makeAnomaly({
        id: "zec-up",
        assetId: "zcash",
        symbol: "ZEC",
        timestampMs: ts + 10 * 60_000,
        detectedAt: new Date(ts + 10 * 60_000).toISOString(),
        direction: "up",
        returnPct: 16.4,
        zScore: 4.1,
      }),
      attribution: {
        eventId: "zec-up",
        assetId: "zcash",
        symbol: "ZEC",
        primaryCatalystTag: "NEWS_SHOCK",
        secondaryTags: [],
        confidenceScore: 86,
        explanation: "Privacy coins rallied on quantum-resistance narrative rotation.",
        isMarketBeta: false,
        sources: [],
        modelUsed: "gemini-3.5-flash-lite",
        attributedAt: new Date(ts + 10 * 60_000).toISOString(),
      },
    };

    const paxgUp: AttributedAnomaly = {
      anomaly: makeAnomaly({
        id: "paxg-up",
        assetId: "pax-gold",
        symbol: "PAXG",
        timestampMs: ts + 15 * 60_000,
        detectedAt: new Date(ts + 15 * 60_000).toISOString(),
        direction: "up",
        returnPct: 2.3,
        zScore: 2.9,
      }),
      attribution: {
        eventId: "paxg-up",
        assetId: "pax-gold",
        symbol: "PAXG",
        primaryCatalystTag: "NEWS_SHOCK",
        secondaryTags: [],
        confidenceScore: 80,
        explanation: "Tokenized gold caught safe-haven bids.",
        isMarketBeta: false,
        sources: [],
        modelUsed: "gemini-3.5-flash-lite",
        attributedAt: new Date(ts + 15 * 60_000).toISOString(),
      },
    };

    const decouplings = detectCrossAssetDecouplings({
      attributedAnomalies: [btcDown, zecUp, paxgUp],
      watchlist: MINI_WATCHLIST,
    });

    assert.equal(decouplings.length, 1);
    assert.equal(decouplings[0]!.winners.length, 2);
    assert.equal(decouplings[0]!.losers.length, 1);
    assert.equal(decouplings[0]!.winners[0]!.symbol, "ZEC");
    assert.equal(decouplings[0]!.losers[0]!.symbol, "BTC");

    // Also verify Volatility DNA aggregation
    const dna = computeVolatilityDna({
      assetId: "zcash",
      symbol: "ZEC",
      history: [zecUp],
      lookbackDays: 90,
      thresholdPct: 5,
    });
    assert.equal(dna.totalSignificantMoves, 1);
    assert.equal(dna.breakdown[0]!.category, "NEWS_SHOCK");
    assert.equal(dna.breakdown[0]!.sharePct, 100);
  });

  it("deduplicates repeated news stories across feeds while keeping higher-quality items with images", () => {
    const now = Date.now();
    const events: RawCatalystEvent[] = [
      {
        id: "rss-1",
        category: "NEWS_SHOCK",
        sourceType: "rss",
        sourceName: "CoinDesk",
        sourceUrl: "https://coindesk.com/markets/quantum-elliptic-curve-rsa-warning/",
        title: "Quantum researchers warn elliptic curve RSA encryption faces faster break timeline",
        summary: "Short summary.",
        occurredAt: new Date(now - 30 * 60_000).toISOString(),
        assetIds: ["bitcoin"],
        chain: "global",
        authorityScore: 0.72,
      },
      {
        id: "cg-1",
        category: "NEWS_SHOCK",
        sourceType: "coingecko_news",
        sourceName: "CoinGecko News",
        sourceUrl: "https://www.coindesk.com/markets/quantum-elliptic-curve-rsa-warning",
        title: "Quantum researchers warn elliptic curve RSA encryption faces faster break timeline",
        summary:
          "Detailed report covering accelerated quantum computing breakthroughs and impact on elliptic curve and RSA encryption across crypto.",
        occurredAt: new Date(now - 20 * 60_000).toISOString(),
        assetIds: ["bitcoin", "solana"],
        chain: "global",
        authorityScore: 0.85,
        imageUrl: "https://assets.coingecko.com/news/quantum.png",
      },
      {
        id: "rss-2",
        category: "NEWS_SHOCK",
        sourceType: "rss",
        sourceName: "Decrypt",
        sourceUrl: "https://decrypt.co/quantum-warning-story",
        title: "Quantum researchers warn elliptic curve and RSA encryption faces faster break timeline",
        summary: "Syndicated rewrite of the same quantum encryption headline.",
        occurredAt: new Date(now - 10 * 60_000).toISOString(),
        assetIds: ["bitcoin"],
        chain: "global",
        authorityScore: 0.7,
      },
      {
        id: "cg-2",
        category: "CHAIN_UPGRADE",
        sourceType: "github_release",
        sourceName: "GitHub",
        sourceUrl: "https://github.com/firedancer-io/firedancer/releases/tag/v1.0",
        title: "Solana Firedancer Validator Upgrade Ships Mainnet Client",
        summary: "Distinct protocol upgrade story.",
        occurredAt: new Date(now - 5 * 60_000).toISOString(),
        assetIds: ["solana"],
        chain: "solana",
        authorityScore: 0.9,
      },
    ];

    const deduped = deduplicateCatalystEvents(events);
    assert.equal(deduped.length, 2);
    assert.ok(deduped.some((e) => e.id === "cg-1" && Boolean(e.imageUrl)));
    assert.ok(deduped.some((e) => e.id === "cg-2"));
  });

  it("deduplicates repeated MARKET_BETA attributions for the same asset within 18h", () => {
    const baseTs = Date.now() - 2 * 3600_000;
    const makeBeta = (id: string, offsetMin: number, z: number, conf: number): AttributedAnomaly => ({
      anomaly: makeAnomaly({
        id,
        assetId: "solana",
        symbol: "SOL",
        timestampMs: baseTs + offsetMin * 60_000,
        detectedAt: new Date(baseTs + offsetMin * 60_000).toISOString(),
        direction: "down",
        returnPct: -6.2,
        zScore: z,
      }),
      attribution: {
        eventId: id,
        assetId: "solana",
        symbol: "SOL",
        primaryCatalystTag: "MARKET_BETA",
        secondaryTags: [],
        confidenceScore: conf,
        explanation: "SOL moved -6.2% tracking broader BTC beta selloff.",
        isMarketBeta: true,
        sources: [],
        modelUsed: "deterministic-beta-filter",
        attributedAt: new Date(baseTs + offsetMin * 60_000).toISOString(),
      },
    });

    const distinctUpgrade: AttributedAnomaly = {
      anomaly: makeAnomaly({
        id: "sol-upgrade-1",
        assetId: "solana",
        symbol: "SOL",
        timestampMs: baseTs + 90 * 60_000,
        detectedAt: new Date(baseTs + 90 * 60_000).toISOString(),
        direction: "up",
        returnPct: 8.1,
        zScore: 3.8,
      }),
      attribution: {
        eventId: "sol-upgrade-1",
        assetId: "solana",
        symbol: "SOL",
        primaryCatalystTag: "CHAIN_UPGRADE",
        secondaryTags: [],
        confidenceScore: 90,
        explanation: "SOL surged on Firedancer validator upgrade release.",
        isMarketBeta: false,
        sources: [],
        modelUsed: "gemini-3.5-flash-lite",
        attributedAt: new Date(baseTs + 90 * 60_000).toISOString(),
      },
    };

    const result = deduplicateAttributedAnomalies([
      makeBeta("beta-1", 0, -2.6, 70),
      makeBeta("beta-2", 60, -3.4, 82),
      makeBeta("beta-3", 120, -2.8, 74),
      distinctUpgrade,
    ]);

    assert.equal(result.length, 2);
    assert.ok(result.some((r) => r.anomaly.id === "beta-2"));
    assert.ok(result.some((r) => r.anomaly.id === "sol-upgrade-1"));
  });

  it("detects RWA US-equity and 24x5 gold market sessions and tags off-hours de-pegs", async () => {
    // Saturday 19:00 UTC = Saturday 14:00 ET (US Equity & Gold both closed)
    const saturday = new Date("2026-12-12T19:00:00Z");
    assert.equal(getRwaMarketSession("US_EQUITY", saturday), "US_EQUITY_CLOSED");
    assert.equal(getRwaMarketSession("COMMODITY_GOLD", saturday), "GOLD_WEEKEND_CLOSED");

    // Monday 15:30 UTC = Monday 10:30 ET (US Equity regular hours)
    const mondayMorning = new Date("2026-12-14T15:30:00Z");
    assert.equal(getRwaMarketSession("US_EQUITY", mondayMorning), "US_EQUITY_REGULAR");
    assert.equal(getRwaMarketSession("COMMODITY_GOLD", mondayMorning), "GOLD_24X5_OPEN");

    // Direct evaluateRwaDepeg test: NVDAx drops -4.2% on Saturday vs $140 Friday close with no news
    const depeg = evaluateRwaDepeg({
      symbol: "NVDAx",
      subtype: "US_EQUITY",
      onchainPrice: 134.12,
      referenceClosePrice: 140,
      onchainMovePct: -4.2,
      hasBreakingNews: false,
      now: saturday,
    });
    assert.equal(depeg.isDepegAnomaly, true);
    assert.equal(depeg.session, "US_EQUITY_CLOSED");
    assert.equal(depeg.depegPct, -4.2);

    // End-to-end Layer C attribution on tokenized_rwa produces RWA_WEEKEND_DEPEG with 0 LLM calls
    const rwaAttr = await attributeVolatilityAnomaly({
      anomaly: makeAnomaly({
        id: "nvdax-weekend-1",
        assetId: "nvdax",
        symbol: "NVDAx",
        priceUsd: 134.12,
        returnPct: -4.2,
        direction: "down",
        zScore: -3.1,
        timestampMs: saturday.getTime(),
        detectedAt: saturday.toISOString(),
      }),
      chain: "solana",
      catalystEvents: [],
      assetCategory: "tokenized_rwa",
      rwaSubtype: "US_EQUITY",
      rwaReferenceClosePrice: 140,
      now: saturday,
    });
    assert.equal(rwaAttr.primaryCatalystTag, "RWA_WEEKEND_DEPEG");
    assert.equal(rwaAttr.modelUsed, "rwa-session-deterministic");
    assert.ok(rwaAttr.confidenceScore >= 80);
  });

  it("calculates deterministic calibrated confidence scores and penalizes weak single RSS hits", () => {
    const t0 = new Date("2026-12-10T12:00:00Z");

    // Strong Tier 1 (Helius/GitHub) within 15m + 2 corroborating sources
    const strong = calculateDeterministicConfidence({
      sourceTier: 1,
      corroboratingSourceCount: 2,
      eventDetectedAt: t0,
      catalystPublishedAt: new Date(t0.getTime() - 15 * 60_000),
      zScore: 3.5,
      volumeMultiple: 3.8,
      betaAdjustedDivergence: 6.2,
      entityMatchType: "EXACT_ASSET",
      llmAlignmentFlag: "STRONG",
    });
    assert.ok(strong.score >= 90);
    assert.equal(strong.meetsWebhookThreshold, true);
    assert.equal(strong.breakdown.corroborationBonus, 6);

    // Weak single Tier 3 RSS > 2h old with WEAK alignment -> heavily penalized
    const weak = calculateDeterministicConfidence({
      sourceTier: 3,
      corroboratingSourceCount: 1,
      eventDetectedAt: t0,
      catalystPublishedAt: new Date(t0.getTime() - 150 * 60_000),
      zScore: 2.1,
      volumeMultiple: 1.4,
      betaAdjustedDivergence: 0.8,
      entityMatchType: "MACRO_WIDE",
      llmAlignmentFlag: "WEAK",
    });
    assert.ok(weak.score < 30);
    assert.equal(weak.meetsWebhookThreshold, false);
    assert.equal(weak.breakdown.penalty, 40);
  });
});
