import type { WatchlistAsset } from "@cvae/shared";

export interface NarrativeThemeRule {
  id: string;
  label: string;
  colorHex: string;
  keywords: string[];
  defaultAssetIds: string[];
  chain: string;
  impactBrief: string;
  directionalHints: Record<string, "bullish" | "bearish" | "volatile">;
}

export const NARRATIVE_THEMES: NarrativeThemeRule[] = [
  {
    id: "quantum_cryptography",
    label: "Quantum / Cryptography Shock",
    colorHex: "#ef4444",
    keywords: [
      "quantum",
      "elliptic curve",
      "ecdsa",
      "rsa",
      "shor",
      "post-quantum",
      "pqc",
      "encryption break",
      "cryptography",
      "qubit",
      "quantum computing",
      "secp256k1",
      "ed25519",
    ],
    defaultAssetIds: [
      "bitcoin",
      "ethereum",
      "solana",
      "zcash",
      "pax-gold",
      "nvdax",
    ],
    chain: "global",
    impactBrief:
      "Accelerated quantum threat to ECC/RSA cryptography pressures public-key L1s (BTC, ETH, SOL) while triggering rotations into privacy/PQC narratives (ZEC) and tokenized safe havens (PAXG).",
    directionalHints: {
      bitcoin: "bearish",
      ethereum: "bearish",
      solana: "bearish",
      zcash: "volatile",
      "pax-gold": "bullish",
      "tether-gold": "bullish",
      nvdax: "volatile",
    },
  },
  {
    id: "ai_equities_tech",
    label: "AI / Equities & Tech Shock",
    colorHex: "#ec4899",
    keywords: [
      "nvidia",
      "nvda",
      "semiconductor",
      "ai chip",
      "tesla",
      "tsla",
      "nasdaq",
      "s&p 500",
      "wall street",
      "stock market",
      "equities",
      "tech selloff",
      "earnings",
    ],
    defaultAssetIds: [
      "nvdax",
      "tslax",
      "spyx",
      "render-token",
      "grass",
      "bitcoin",
    ],
    chain: "global",
    impactBrief:
      "AI hardware and US equity volatility directly reprices Solana tokenized stocks (NVDAx, TSLAx, SPYx) and spills over into AI/DePIN tokens (RENDER, GRASS) and risk-on crypto.",
    directionalHints: {
      nvdax: "volatile",
      tslax: "volatile",
      spyx: "volatile",
      "render-token": "volatile",
      grass: "volatile",
    },
  },
  {
    id: "defi_liquidity_tvl",
    label: "DeFi TVL & Liquidity Drain",
    colorHex: "#f97316",
    keywords: [
      "tvl",
      "total value locked",
      "liquidity",
      "liquidation",
      "deleveraging",
      "outflow",
      "cascade",
      "stablecoin",
      "unstake",
      "withdrawal",
      "margin call",
    ],
    defaultAssetIds: [
      "solana",
      "ethereum",
      "bitcoin",
      "jupiter-exchange-solana",
      "kamino",
      "drift-protocol",
      "raydium",
    ],
    chain: "global",
    impactBrief:
      "DeFi TVL contractions and forced liquidations amplify downside volatility across high-beta DeFi/DEX/lending protocols and L1 collateral assets.",
    directionalHints: {
      solana: "bearish",
      ethereum: "bearish",
      "jupiter-exchange-solana": "bearish",
      kamino: "bearish",
      "drift-protocol": "bearish",
      raydium: "bearish",
    },
  },
  {
    id: "macro_rates",
    label: "Macro Rates & Policy",
    colorHex: "#eab308",
    keywords: [
      "fomc",
      "federal reserve",
      "fed ",
      "powell",
      "cpi",
      "inflation",
      "interest rate",
      "tariff",
      "treasury yield",
      "recession",
      "rate cut",
      "rate hike",
      "payroll",
    ],
    defaultAssetIds: ["bitcoin", "ethereum", "solana", "spyx", "pax-gold"],
    chain: "global",
    impactBrief:
      "Macro liquidity expectations drive correlated beta swings across BTC, SOL, tokenized S&P 500 (SPYx), and tokenized gold (PAXG).",
    directionalHints: {
      bitcoin: "volatile",
      ethereum: "volatile",
      solana: "volatile",
      spyx: "volatile",
      "pax-gold": "volatile",
    },
  },
  {
    id: "solana_ecosystem",
    label: "Solana Ecosystem & Upgrades",
    colorHex: "#8b5cf6",
    keywords: [
      "solana",
      "alpenglow",
      "firedancer",
      "agave",
      "jito",
      "jupiter",
      "raydium",
      "kamino",
      "drift",
      "pump.fun",
      "spl token",
      "validator",
    ],
    defaultAssetIds: [
      "solana",
      "jupiter-exchange-solana",
      "jito-governance-token",
      "raydium",
      "jito-staked-sol",
    ],
    chain: "solana",
    impactBrief:
      "Solana network throughput, validator client releases, and DEX volume shifts concentrate volatility in SOL, LSTs (JITOSOL/MSOL), and Solana DeFi tokens.",
    directionalHints: {
      solana: "volatile",
      "jupiter-exchange-solana": "volatile",
      "jito-governance-token": "volatile",
      raydium: "volatile",
    },
  },
  {
    id: "regulatory_etf",
    label: "Institutional, ETF & Regulation",
    colorHex: "#3b82f6",
    keywords: [
      "sec ",
      "cftc",
      "etf",
      "blackrock",
      "fidelity",
      "microstrategy",
      "strategy",
      "treasury",
      "institutional",
      "approval",
      "lawsuit",
      "regulation",
      "senate",
    ],
    defaultAssetIds: ["bitcoin", "ethereum", "solana", "hyperliquid"],
    chain: "global",
    impactBrief:
      "ETF flow shifts, corporate treasury announcements, and regulatory rulings reshape institutional positioning in major L1s.",
    directionalHints: {
      bitcoin: "volatile",
      ethereum: "volatile",
      solana: "volatile",
    },
  },
  {
    id: "security_exploit",
    label: "Security Exploit / Hack",
    colorHex: "#dc2626",
    keywords: [
      "hack",
      "hacked",
      "exploit",
      "drained",
      "vulnerability",
      "breach",
      "rug pull",
      "stolen",
      "compromised",
    ],
    defaultAssetIds: ["ethereum", "solana", "bitcoin"],
    chain: "global",
    impactBrief:
      "Protocol exploits and security breaches trigger abrupt liquidity exits and contagion risk across affected ecosystems.",
    directionalHints: {
      ethereum: "bearish",
      solana: "bearish",
    },
  },
];

export interface ClassifiedNewsTheme {
  themeId: string;
  themeLabel: string;
  themeColorHex: string;
  impactBrief: string;
  assetIds: string[];
  chain: string;
  directionalHints: Record<string, "bullish" | "bearish" | "volatile">;
}

/**
 * Combines direct ticker/name entity matching with macro thematic shock rules
 * (e.g., Quantum/ECC/RSA terror, NVDA/AI selloff, DeFi TVL drain).
 */
export function classifyNewsTheme(
  text: string,
  watchlist: WatchlistAsset[],
): ClassifiedNewsTheme {
  const lower = text.toLowerCase();
  const directAssets = new Set<string>();
  const directChains = new Set<string>();

  for (const asset of watchlist) {
    const sym = asset.symbol.toLowerCase();
    const name = asset.name.toLowerCase();
    const rwaBase = asset.rwaUnderlying?.toLowerCase();

    const hasCashtag = lower.includes(`$${sym}`);
    const hasName = name.length >= 4 && lower.includes(name);
    const hasWordSymbol =
      sym.length >= 3 &&
      new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        text,
      );
    const hasUnderlying =
      rwaBase &&
      rwaBase.length >= 3 &&
      new RegExp(`\\b${rwaBase}\\b`, "i").test(text);

    if (hasCashtag || hasName || hasWordSymbol || hasUnderlying) {
      directAssets.add(asset.id);
      directChains.add(asset.chain);
    }
  }

  // Score narrative themes by keyword hits
  let bestTheme: NarrativeThemeRule | null = null;
  let bestHits = 0;
  for (const rule of NARRATIVE_THEMES) {
    const hits = rule.keywords.filter((kw) => lower.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestTheme = rule;
    }
  }

  const combinedAssets = new Set<string>(directAssets);
  if (bestTheme) {
    for (const id of bestTheme.defaultAssetIds) {
      combinedAssets.add(id);
    }
  } else if (combinedAssets.size === 0) {
    // Broad market news defaults to top benchmarks so users can see market context
    combinedAssets.add("bitcoin");
    combinedAssets.add("ethereum");
    combinedAssets.add("solana");
  }

  const chain = bestTheme
    ? bestTheme.chain
    : directChains.size === 1
      ? [...directChains][0]!
      : "global";

  return {
    themeId: bestTheme?.id ?? "general_crypto",
    themeLabel: bestTheme?.label ?? "Market & Crypto News",
    themeColorHex: bestTheme?.colorHex ?? "#64748b",
    impactBrief:
      bestTheme?.impactBrief ??
      "Market-moving headline tracked against related major crypto, Solana ecosystem, and RWA prices.",
    assetIds: [...combinedAssets].slice(0, 8),
    chain,
    directionalHints: bestTheme?.directionalHints ?? {},
  };
}
