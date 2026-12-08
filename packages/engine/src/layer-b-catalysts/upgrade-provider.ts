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

const MONITORED_GITHUB_REPOS = [
  {
    repo: "anza-xyz/agave",
    chain: "solana",
    assetIds: ["solana", "jito-governance-token", "jito-staked-sol"],
    label: "Solana Agave Validator",
  },
  {
    repo: "firedancer-io/firedancer",
    chain: "solana",
    assetIds: ["solana", "jito-staked-sol", "marinade-staked-sol"],
    label: "Solana Firedancer",
  },
] as const;

/**
 * Layer B — Category 4: Chain & Protocol Upgrades
 * Primary sources: Live GitHub Releases (Agave / Firedancer) + curated upgrade calendar JSON.
 */
export class ProtocolUpgradeProvider implements CatalystProvider {
  readonly name = "protocol_upgrade_provider";

  constructor(
    private readonly curatedUpgrades: CuratedUpgradeEntry[] = [],
    private readonly githubToken?: string,
    private readonly enableGithub = true,
  ) {}

  async fetchRecentEvents(): Promise<RawCatalystEvent[]> {
    const curated: RawCatalystEvent[] = this.curatedUpgrades.map((u) => ({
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

    const githubReleases = this.enableGithub
      ? await this.fetchGithubReleases().catch(() => [])
      : [];

    return [...curated, ...githubReleases];
  }

  private async fetchGithubReleases(): Promise<RawCatalystEvent[]> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "SolVision-App",
      ...(this.githubToken ? { Authorization: `Bearer ${this.githubToken}` } : {}),
    };

    const settled = await Promise.allSettled(
      MONITORED_GITHUB_REPOS.map(async (target) => {
        const res = await fetch(
          `https://api.github.com/repos/${target.repo}/releases?per_page=3`,
          { headers, signal: AbortSignal.timeout(4000) },
        );
        if (!res.ok) return [];
        const releases = (await res.json()) as Array<{
          id: number;
          tag_name: string;
          name?: string;
          html_url: string;
          published_at?: string;
          body?: string;
        }>;
        const out: RawCatalystEvent[] = [];
        for (const rel of releases) {
          if (!rel.published_at) continue;
          out.push({
            id: `gh-release-${target.repo.replace("/", "-")}-${rel.id}`,
            category: "CHAIN_UPGRADE",
            sourceType: "github_release",
            sourceName: `GitHub (${target.repo})`,
            sourceUrl: rel.html_url,
            title: `${target.label} Release ${rel.tag_name}${rel.name ? `: ${rel.name}` : ""}`,
            summary: (rel.body || `Official release ${rel.tag_name} published on ${target.repo}.`)
              .replace(/\s+/g, " ")
              .slice(0, 320),
            occurredAt: rel.published_at,
            assetIds: [...target.assetIds],
            chain: target.chain,
            authorityScore: 0.92,
          });
        }
        return out;
      }),
    );

    const events: RawCatalystEvent[] = [];
    for (const r of settled) {
      if (r.status === "fulfilled") events.push(...r.value);
    }
    return events;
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
