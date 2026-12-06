import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

export interface CuratedUpgradeEntry {
  id: string;
  chain: string;
  assetIds: string[];
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl?: string;
  status: "scheduled" | "active" | "completed";
  scheduledAt: string;
  severity: "low" | "medium" | "high";
}

/**
 * Layer B — Category 4: Chain & Protocol Upgrades
 * Primary sources: GitHub Releases (Agave/Firedancer/Ethereum) + curated upgrade calendar JSON.
 */
export class ProtocolUpgradeProvider implements CatalystProvider {
  readonly name = "protocol_upgrade_provider";

  constructor(private readonly curatedUpgrades: CuratedUpgradeEntry[] = []) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    return this.curatedUpgrades.map((u) => ({
      id: u.id,
      category: "CHAIN_UPGRADE",
      sourceType: "curated_registry",
      sourceName: u.sourceName,
      sourceUrl: u.sourceUrl,
      title: u.title,
      summary: u.summary,
      occurredAt: u.scheduledAt,
      assetIds: u.assetIds,
      chain: u.chain,
      authorityScore: 0.9,
      metadata: { status: u.status },
    }));
  }

  async fetchUpcomingRisks(): Promise<UpcomingRiskEvent[]> {
    const now = Date.now();
    return this.curatedUpgrades
      .filter((u) => u.status !== "completed" && Date.parse(u.scheduledAt) > now)
      .map((u) => ({
        id: u.id,
        title: u.title,
        summary: u.summary,
        category: "CHAIN_UPGRADE",
        chain: u.chain,
        assetIds: u.assetIds,
        scheduledAt: u.scheduledAt,
        hoursUntil: Number(
          ((Date.parse(u.scheduledAt) - now) / (1000 * 3600)).toFixed(1),
        ),
        severity: u.severity,
        sourceName: u.sourceName,
        sourceUrl: u.sourceUrl,
      }));
  }
}
