import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

export interface CuratedMilestoneEntry {
  id: string;
  chain: string;
  assetIds: string[];
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  scheduledAt: string;
  severity: "low" | "medium" | "high";
}

/**
 * Layer B — Category 5: Structural Chain Milestones
 * Primary sources: Semi-static Event Registry JSON + CoinGecko Coin Details / Status Updates.
 */
export class StructuralMilestoneProvider implements CatalystProvider {
  readonly name = "structural_milestone_provider";

  constructor(private readonly curatedMilestones: CuratedMilestoneEntry[] = []) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    return this.curatedMilestones.map((m) => ({
      id: m.id,
      category: "MACRO_MILESTONE",
      sourceType: "curated_registry",
      sourceName: m.sourceName,
      sourceUrl: m.sourceUrl,
      title: m.title,
      summary: m.summary,
      occurredAt: m.scheduledAt,
      assetIds: m.assetIds,
      chain: m.chain,
      authorityScore: 0.85,
    }));
  }

  async fetchUpcomingRisks(): Promise<UpcomingRiskEvent[]> {
    const now = Date.now();
    return this.curatedMilestones
      .filter((m) => Date.parse(m.scheduledAt) > now)
      .map((m) => ({
        id: m.id,
        title: m.title,
        summary: m.summary,
        category: "MACRO_MILESTONE",
        chain: m.chain,
        assetIds: m.assetIds,
        scheduledAt: m.scheduledAt,
        hoursUntil: Number(
          ((Date.parse(m.scheduledAt) - now) / (1000 * 3600)).toFixed(1),
        ),
        severity: m.severity,
        sourceName: m.sourceName,
        sourceUrl: m.sourceUrl,
      }));
  }
}
