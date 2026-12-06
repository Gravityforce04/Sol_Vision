import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";

export interface CatalystFetchContext {
  assetIds?: string[];
  sinceIso?: string;
}

export interface CatalystProvider {
  readonly name: string;
  fetchRecentEvents(context?: CatalystFetchContext): Promise<RawCatalystEvent[]>;
  fetchUpcomingRisks?(): Promise<UpcomingRiskEvent[]>;
}
