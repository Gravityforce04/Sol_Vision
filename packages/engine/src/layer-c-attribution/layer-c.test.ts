import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  AnomalyEvent,
  AttributedAnomaly,
  RawCatalystEvent,
  WatchlistAsset,
} from "@cvae/shared";
import { matchEntitiesInText } from "../layer-b-catalysts/news-provider.js";
import { attributeVolatilityAnomaly } from "./attributor.js";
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
    assert.equal(result.confidenceScore, 91);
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
});
