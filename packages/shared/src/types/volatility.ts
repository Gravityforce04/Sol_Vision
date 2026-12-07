export type VolatilityWindow =
  | "15m"
  | "1h"
  | "4h"
  | "24h"
  | "7d"
  | "1m"
  | "3m"
  | "1y"
  | "max";

export type AnomalySeverity = "moderate" | "high" | "extreme";

export type MoveDirection = "up" | "down";

export interface RollingVolatilityStats {
  window: VolatilityWindow;
  latestReturnPct: number;
  rollingMeanPct: number;
  rollingStdDevPct: number;
  realizedVolatilityPct: number;
  zScore: number;
  volumeRatioVs7dMa: number;
}

export interface CrossAssetDivergence {
  benchmarkId: string;
  benchmarkReturnPct: number;
  estimatedBeta: number;
  expectedReturnPct: number;
  residualReturnPct: number;
  residualZScore: number;
  /** True when the asset's move is statistically idiosyncratic rather than pure market beta */
  isIdiosyncratic: boolean;
}

export interface AnomalyEvent {
  id: string;
  assetId: string;
  symbol: string;
  window: VolatilityWindow;
  detectedAt: string;
  timestampMs: number;
  direction: MoveDirection;
  priceUsd: number;
  returnPct: number;
  zScore: number;
  realizedVolatilityPct: number;
  volumeRatioVs7dMa: number;
  severity: AnomalySeverity;
  triggerReason: "z_score" | "volume_spike" | "both" | "price_shock" | "multi_day_regime";
  divergence: CrossAssetDivergence;
}

export interface VolatilityDnaBucket {
  category: string;
  eventCount: number;
  sharePct: number;
  avgAbsReturnPct: number;
}

export interface VolatilityDnaProfile {
  assetId: string;
  symbol: string;
  lookbackDays: number;
  totalSignificantMoves: number;
  thresholdPct: number;
  breakdown: VolatilityDnaBucket[];
  generatedAt: string;
}
