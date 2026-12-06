import { Hono } from "hono";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  HeliusSolanaClient,
  ProtocolUpgradeProvider,
  StructuralMilestoneProvider,
  UnstakeLiquidityProvider,
  type CuratedMilestoneEntry,
  type CuratedUpgradeEntry,
} from "@cvae/engine";

export const radarRoutes = new Hono();

/**
 * GET /api/v1/radar/upcoming
 * Standout Upgrade #3: Forward-Looking 72h Catalyst Risk Radar
 * (Solana Epoch unstake boundaries, protocol upgrades, token unlocks, FOMC/macro dates).
 */
radarRoutes.get("/upcoming", async (c) => {
  const upgradesFile = fileURLToPath(
    new URL("../../../../data/curated/protocol_upgrades.json", import.meta.url),
  );
  const milestonesFile = fileURLToPath(
    new URL(
      "../../../../data/curated/structural_milestones.json",
      import.meta.url,
    ),
  );

  const upgradesData = JSON.parse(readFileSync(upgradesFile, "utf-8")) as {
    upgrades: CuratedUpgradeEntry[];
  };
  const milestonesData = JSON.parse(readFileSync(milestonesFile, "utf-8")) as {
    milestones: CuratedMilestoneEntry[];
  };

  const upgradeProvider = new ProtocolUpgradeProvider(upgradesData.upgrades);
  const milestoneProvider = new StructuralMilestoneProvider(
    milestonesData.milestones,
  );

  const rpcUrl = process.env.SOLANA_RPC_URL;
  const unstakeProvider = new UnstakeLiquidityProvider(
    rpcUrl ? new HeliusSolanaClient(rpcUrl) : undefined,
  );

  const [upgradeRisks, milestoneRisks, unstakeRisks] = await Promise.all([
    upgradeProvider.fetchUpcomingRisks(),
    milestoneProvider.fetchUpcomingRisks(),
    unstakeProvider.fetchUpcomingRisks().catch(() => []),
  ]);

  const events = [...unstakeRisks, ...upgradeRisks, ...milestoneRisks].sort(
    (a, b) => a.hoursUntil - b.hoursUntil,
  );

  return c.json({
    attribution: "Data powered by CoinGecko API & Helius Solana RPC",
    count: events.length,
    events,
  });
});
