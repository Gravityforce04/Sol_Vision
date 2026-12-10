import type { WatchlistAsset } from "@cvae/shared";

export type RwaSubtype = "US_EQUITY" | "COMMODITY_GOLD";

export type RwaMarketSession =
  | "US_EQUITY_REGULAR"
  | "US_EQUITY_EXTENDED"
  | "US_EQUITY_CLOSED"
  | "GOLD_24X5_OPEN"
  | "GOLD_WEEKEND_CLOSED";

export interface RwaDepegInput {
  symbol: string;
  subtype: RwaSubtype;
  onchainPrice: number;
  /** Last TradFi reference close (e.g., Friday 16:00 ET for US equities or 17:00 ET for gold) */
  referenceClosePrice: number | null;
  /** Detected on-chain price shock % (e.g., +4.2 or -3.8) */
  onchainMovePct: number;
  /** True only if verified Tier 1/2 breaking news landed within ±2h */
  hasBreakingNews: boolean;
  now?: Date;
}

export interface RwaDepegResult {
  session: RwaMarketSession;
  depegPct: number | null;
  isDepegAnomaly: boolean;
  reason?: string;
}

function getNewYorkParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value]),
  );

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  // Some ICU implementations format midnight as "24" under hour12: false
  const hourNum = Number(parts.hour) % 24;
  const minNum = Number(parts.minute) || 0;

  return {
    dayOfWeek: dayMap[parts.weekday ?? "Sun"] ?? 0,
    minutesSinceMidnight: hourNum * 60 + minNum,
  };
}

/**
 * Classifies a tokenized RWA watchlist asset into US_EQUITY (NVDAx, TSLAx, SPYx)
 * vs COMMODITY_GOLD (PAXG, XAUT).
 */
export function getRwaSubtype(
  asset: Pick<WatchlistAsset, "id" | "symbol" | "sector" | "rwaUnderlying">,
): RwaSubtype {
  const haystack = `${asset.id} ${asset.symbol} ${asset.sector} ${asset.rwaUnderlying ?? ""}`.toLowerCase();
  if (
    haystack.includes("gold") ||
    haystack.includes("paxg") ||
    haystack.includes("xaut") ||
    haystack.includes("xau")
  ) {
    return "COMMODITY_GOLD";
  }
  return "US_EQUITY";
}

/**
 * Convenience helper checking whether regular US equity market hours (Mon-Fri 09:30-16:00 ET) are open.
 */
export function isUsMarketOpen(utcDate = new Date()): boolean {
  return getRwaMarketSession("US_EQUITY", utcDate) === "US_EQUITY_REGULAR";
}

/**
 * Determines the current TradFi trading session in America/New_York time
 * for tokenized US equities (regular/extended/closed) and tokenized gold (24/5 vs weekend closed).
 */
export function getRwaMarketSession(
  subtype: RwaSubtype,
  now = new Date(),
): RwaMarketSession {
  const { dayOfWeek, minutesSinceMidnight } = getNewYorkParts(now);

  if (subtype === "COMMODITY_GOLD") {
    // Spot gold (XAU) trades 24/5: Sunday 18:00 ET -> Friday 17:00 ET
    const isWeekendClosed =
      dayOfWeek === 6 ||
      (dayOfWeek === 5 && minutesSinceMidnight >= 17 * 60) ||
      (dayOfWeek === 0 && minutesSinceMidnight < 18 * 60);

    return isWeekendClosed ? "GOLD_WEEKEND_CLOSED" : "GOLD_24X5_OPEN";
  }

  // US Equities (NVDAx, TSLAx, SPYx)
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return "US_EQUITY_CLOSED";
  }

  const REGULAR_OPEN = 9 * 60 + 30; // 09:30 ET
  const REGULAR_CLOSE = 16 * 60; // 16:00 ET
  const PREMARKET_OPEN = 4 * 60; // 04:00 ET
  const AFTERHOURS_CLOSE = 20 * 60; // 20:00 ET

  if (
    minutesSinceMidnight >= REGULAR_OPEN &&
    minutesSinceMidnight < REGULAR_CLOSE
  ) {
    return "US_EQUITY_REGULAR";
  }
  if (
    (minutesSinceMidnight >= PREMARKET_OPEN &&
      minutesSinceMidnight < REGULAR_OPEN) ||
    (minutesSinceMidnight >= REGULAR_CLOSE &&
      minutesSinceMidnight < AFTERHOURS_CLOSE)
  ) {
    return "US_EQUITY_EXTENDED";
  }

  return "US_EQUITY_CLOSED";
}

/**
 * Evaluates whether a tokenized RWA move is caused by off-hours/weekend thin-book DEX liquidity
 * or an abnormal on-chain de-peg relative to the last TradFi reference close price.
 */
export function evaluateRwaDepeg(input: RwaDepegInput): RwaDepegResult {
  const session = getRwaMarketSession(input.subtype, input.now);
  const depegPct =
    input.referenceClosePrice && input.referenceClosePrice > 0
      ? Number(
          (
            ((input.onchainPrice - input.referenceClosePrice) /
              input.referenceClosePrice) *
            100
          ).toFixed(2),
        )
      : null;

  const isMarketClosed =
    session === "US_EQUITY_CLOSED" || session === "GOLD_WEEKEND_CLOSED";

  // Case 1: Underlying TradFi market is closed & no verified breaking macro/earnings news
  if (isMarketClosed && !input.hasBreakingNews) {
    const significantMove =
      Math.abs(input.onchainMovePct) >= 3.5 ||
      (depegPct !== null && Math.abs(depegPct) >= 2.0);

    if (significantMove) {
      const direction =
        (depegPct ?? input.onchainMovePct) >= 0 ? "premium" : "discount";
      return {
        session,
        depegPct,
        isDepegAnomaly: true,
        reason: `${input.symbol} moved ${input.onchainMovePct > 0 ? "+" : ""}${input.onchainMovePct.toFixed(2)}% while underlying TradFi markets are closed (${session})${
          depegPct !== null
            ? `, trading at a ${Math.abs(depegPct)}% ${direction} to last reference close`
            : ""
        }. Attributed to thin off-hours Solana DEX liquidity rather than equity fundamentals.`,
      };
    }
  }

  // Case 2: Underlying market is open, but on-chain token trades at an extreme >= 3% de-peg
  if (
    !isMarketClosed &&
    depegPct !== null &&
    Math.abs(depegPct) >= 3.0 &&
    !input.hasBreakingNews
  ) {
    const direction = depegPct >= 0 ? "premium" : "discount";
    return {
      session,
      depegPct,
      isDepegAnomaly: true,
      reason: `${input.symbol} is trading at an abnormal ${Math.abs(depegPct)}% on-chain ${direction} vs. its TradFi reference price during ${session}, indicating a Solana DEX liquidity imbalance or arbitrage lag.`,
    };
  }

  return { session, depegPct, isDepegAnomaly: false };
}
