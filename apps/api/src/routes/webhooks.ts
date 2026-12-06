import { Hono } from "hono";
import { VOLATILITY_THRESHOLDS } from "@cvae/shared";

export const webhookRoutes = new Hono();

/**
 * POST /api/v1/webhooks/dispatch
 * Dispatches high-confidence (>80%) volatility attribution alerts to Telegram or Discord.
 */
webhookRoutes.post("/dispatch", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    eventId?: string;
    confidenceScore?: number;
  };

  const confidence = body.confidenceScore ?? 0;
  if (confidence < VOLATILITY_THRESHOLDS.WEBHOOK_ALERT_MIN_CONFIDENCE) {
    return c.json(
      {
        dispatched: false,
        reason: `Confidence ${confidence}% is below alert threshold (${VOLATILITY_THRESHOLDS.WEBHOOK_ALERT_MIN_CONFIDENCE}%).`,
      },
      200,
    );
  }

  // TODO(Day 8): Send formatted payload to DISCORD_WEBHOOK_URL and/or Telegram Bot API.
  return c.json({
    dispatched: false,
    eventId: body.eventId ?? null,
    note: "Webhook dispatcher scaffold ready — configure DISCORD_WEBHOOK_URL or TELEGRAM_BOT_TOKEN.",
  });
});
