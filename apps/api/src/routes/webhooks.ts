import { Hono } from "hono";
import { VOLATILITY_THRESHOLDS } from "@cvae/shared";
import { isAuthorizedSyncRequest } from "../middleware/security.js";
import { dispatchAttributionAlert } from "../services/alerts.js";
import { getAppContext } from "../services/context.js";

export const webhookRoutes = new Hono();

/**
 * POST /api/v1/webhooks/dispatch
 * Dispatches high-confidence (>= 80%) volatility attribution alerts to Discord / Telegram.
 * Pass `{ "eventId": "...", "dryRun": true }` to preview formatted alert payloads without sending.
 */
webhookRoutes.post("/dispatch", async (c) => {
  const ctx = getAppContext();
  const body = (await c.req.json().catch(() => ({}))) as {
    eventId?: string;
    dryRun?: boolean;
  };

  if (!body.dryRun && !isAuthorizedSyncRequest(c)) {
    return c.json(
      { error: "Unauthorized: valid X-Sync-Secret header required for live webhook dispatch." },
      401,
    );
  }

  const recent = await ctx.repo.listAttributedAnomalies(100);
  const target = body.eventId
    ? recent.find((item) => item.anomaly.id === body.eventId)
    : recent.find(
        (item) =>
          item.attribution.confidenceScore >=
          VOLATILITY_THRESHOLDS.WEBHOOK_ALERT_MIN_CONFIDENCE,
      ) ?? recent[0];

  if (!target) {
    return c.json(
      {
        dispatched: false,
        reason: "No attributed anomalies found in SQLite yet. Run POST /api/v1/screener/sync first.",
      },
      404,
    );
  }

  const result = await dispatchAttributionAlert(target, {
    dryRun: body.dryRun,
  });

  return c.json({
    attribution: "Data powered by CoinGecko API",
    ...result,
  });
});
