import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

/**
 * Runs all configured Layer B CatalystProviders in parallel,
 * isolating individual provider failures and deduplicating results by ID.
 */
export class CatalystAggregator {
  constructor(private readonly providers: CatalystProvider[]) {}

  async fetchAllRecentEvents(): Promise<RawCatalystEvent[]> {
    const settled = await Promise.allSettled(
      this.providers.map((p) => p.fetchRecentEvents()),
    );

    const deduped = new Map<string, RawCatalystEvent>();
    for (const res of settled) {
      if (res.status !== "fulfilled") continue;
      for (const ev of res.value) {
        deduped.set(ev.id, ev);
      }
    }

    return [...deduped.values()].sort(
      (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
    );
  }

  async fetchAllUpcomingRisks(): Promise<UpcomingRiskEvent[]> {
    const settled = await Promise.allSettled(
      this.providers
        .filter((p) => typeof p.fetchUpcomingRisks === "function")
        .map((p) => p.fetchUpcomingRisks!()),
    );

    const deduped = new Map<string, UpcomingRiskEvent>();
    for (const res of settled) {
      if (res.status !== "fulfilled") continue;
      for (const risk of res.value) {
        deduped.set(risk.id, risk);
      }
    }

    return [...deduped.values()].sort((a, b) => a.hoursUntil - b.hoursUntil);
  }
}
