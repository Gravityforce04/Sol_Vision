import type { CatalystTag } from "../types/catalyst.js";

export const VOLATILITY_THRESHOLDS = {
  /** Absolute return Z-score threshold to flag a volatility anomaly */
  Z_SCORE_ANOMALY: 2.5,
  /** Extreme Z-score threshold */
  Z_SCORE_EXTREME: 4.0,
  /** Volume spike multiplier vs 7-day moving average */
  VOLUME_SPIKE_MULTIPLIER: 3.0,
  /** Residual Z-score required to override a market-wide beta move */
  IDIOSYNCRATIC_RESIDUAL_Z: 2.0,
  /** Minimum confidence score for Telegram/Discord webhook alerts */
  WEBHOOK_ALERT_MIN_CONFIDENCE: 80,
  /** Time window query around anomaly timestamp T: [T - 2h, T + 30m] */
  WINDOW_LOOKBACK_MS: 2 * 60 * 60 * 1000,
  WINDOW_LOOKAHEAD_MS: 30 * 60 * 1000,
} as const;

export interface CatalystTaxonomyMeta {
  tag: CatalystTag;
  label: string;
  shortLabel: string;
  colorHex: string;
  description: string;
}

export const CATALYST_TAXONOMY: Record<CatalystTag, CatalystTaxonomyMeta> = {
  NEWS_SHOCK: {
    tag: "NEWS_SHOCK",
    label: "News & Macro Shock",
    shortLabel: "News Shock",
    colorHex: "#ef4444",
    description:
      "Breaking news, cryptography/security shocks, regulatory actions, or macro releases (CPI/FOMC).",
  },
  UNSTAKE_PRESSURE: {
    tag: "UNSTAKE_PRESSURE",
    label: "Unstake & Liquidity Exit",
    shortLabel: "Unstake / LP",
    colorHex: "#f97316",
    description:
      "Solana epoch stake deactivation waves, token vesting cliffs, or major DEX LP withdrawals.",
  },
  WHALE_EXIT: {
    tag: "WHALE_EXIT",
    label: "Institutional & Whale Flow",
    shortLabel: "Whale Flow",
    colorHex: "#a855f7",
    description:
      "Large whale transfers/swaps, Hyperliquid cashouts, public treasury trades, or ETF flows.",
  },
  CHAIN_UPGRADE: {
    tag: "CHAIN_UPGRADE",
    label: "Chain & Protocol Upgrade",
    shortLabel: "Upgrade",
    colorHex: "#3b82f6",
    description:
      "Solana Alpenglow/Firedancer releases, hard forks, validator patches, or fee-market changes.",
  },
  MACRO_MILESTONE: {
    tag: "MACRO_MILESTONE",
    label: "Upcoming News & Upgrades",
    shortLabel: "Upcoming",
    colorHex: "#10b981",
    description:
      "Upcoming protocol upgrades, macro releases (FOMC/CPI), tokenomics burns, and scheduled market-moving catalysts ahead.",
  },
  RWA_WEEKEND_DEPEG: {
    tag: "RWA_WEEKEND_DEPEG",
    label: "RWA Off-Hours / De-Peg",
    shortLabel: "RWA De-Peg",
    colorHex: "#eab308",
    description:
      "Solana DEX price divergence from TradFi reference close while underlying US equity or gold markets are closed, or abnormal intraday DEX spread.",
  },
  MARKET_BETA: {
    tag: "MARKET_BETA",
    label: "Market Beta / Macro Correlation",
    shortLabel: "Market Beta",
    colorHex: "#64748b",
    description:
      "Broad market move driven by BTC/SOL/SPY beta rather than an asset-specific catalyst.",
  },
  UNATTRIBUTED: {
    tag: "UNATTRIBUTED",
    label: "Unattributed / Technical Flow",
    shortLabel: "Unattributed",
    colorHex: "#475569",
    description:
      "No high-confidence catalyst detected inside the event window; likely technical or orderflow-driven.",
  },
};
