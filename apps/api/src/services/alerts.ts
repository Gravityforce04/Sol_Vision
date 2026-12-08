import {
  CATALYST_TAXONOMY,
  VOLATILITY_THRESHOLDS,
  type AttributedAnomaly,
} from "@cvae/shared";

export interface AlertDispatchResult {
  dispatched: boolean;
  dryRun: boolean;
  eventId: string;
  channels: {
    discord: { configured: boolean; sent: boolean; error?: string };
    telegram: { configured: boolean; sent: boolean; error?: string };
  };
  formattedPayloads: {
    discord: Record<string, unknown>;
    telegramText: string;
  };
}

function hexToDiscordColor(hex: string): number {
  return Number.parseInt(hex.replace("#", ""), 16) || 0x3b82f6;
}

export function formatAlertPayloads(item: AttributedAnomaly) {
  const { anomaly, attribution } = item;
  const meta = CATALYST_TAXONOMY[attribution.primaryCatalystTag];
  const sign = anomaly.returnPct > 0 ? "+" : "";
  const dirIcon = anomaly.returnPct >= 0 ? "🟢" : "🔴";

  const discord = {
    username: "Volatility Attribution Engine",
    embeds: [
      {
        title: `${dirIcon} $${anomaly.symbol} ${sign}${anomaly.returnPct.toFixed(2)}% (${anomaly.zScore > 0 ? "+" : ""}${anomaly.zScore}σ)`,
        description: attribution.explanation,
        color: hexToDiscordColor(meta.colorHex),
        fields: [
          {
            name: "Primary Catalyst",
            value: `${meta.label} (${attribution.confidenceScore}% confidence)`,
            inline: true,
          },
          {
            name: "Price & Window",
            value: `$${anomaly.priceUsd.toLocaleString()} (${anomaly.window})`,
            inline: true,
          },
          {
            name: "Volume vs 7d MA",
            value: `${anomaly.volumeRatioVs7dMa}x`,
            inline: true,
          },
        ],
        footer: {
          text: "Data powered by CoinGecko API • Crypto & RWA Volatility Attribution Engine",
        },
        timestamp: anomaly.detectedAt,
      },
    ],
  };

  const telegramText = [
    `${dirIcon} *$${anomaly.symbol}* moved *${sign}${anomaly.returnPct.toFixed(2)}%* (${anomaly.zScore > 0 ? "+" : ""}${anomaly.zScore}σ | ${anomaly.window})`,
    `*Catalyst:* ${meta.label} (${attribution.confidenceScore}% confidence)`,
    `*Reason:* ${attribution.explanation}`,
    `_Data powered by CoinGecko API_`,
  ].join("\n");

  return { discord, telegramText };
}

/**
 * Dispatches high-confidence (>= 80% or ALERT_MIN_CONFIDENCE) volatility attribution
 * alerts to Discord and/or Telegram.
 */
export async function dispatchAttributionAlert(
  item: AttributedAnomaly,
  options?: { dryRun?: boolean },
): Promise<AlertDispatchResult> {
  const minConfidence = Number(
    process.env.ALERT_MIN_CONFIDENCE ??
      VOLATILITY_THRESHOLDS.WEBHOOK_ALERT_MIN_CONFIDENCE,
  );
  const dryRun = Boolean(options?.dryRun);
  const formattedPayloads = formatAlertPayloads(item);

  const discordUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  const discordConfigured = Boolean(discordUrl);
  const telegramConfigured = Boolean(tgToken && tgChatId);

  const result: AlertDispatchResult = {
    dispatched: false,
    dryRun,
    eventId: item.anomaly.id,
    channels: {
      discord: { configured: discordConfigured, sent: false },
      telegram: { configured: telegramConfigured, sent: false },
    },
    formattedPayloads,
  };

  if (dryRun || item.attribution.confidenceScore < minConfidence) {
    return result;
  }

  if (discordConfigured && discordUrl) {
    try {
      const res = await fetch(discordUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formattedPayloads.discord),
      });
      result.channels.discord.sent = res.ok;
      if (!res.ok) result.channels.discord.error = `HTTP ${res.status}`;
    } catch (err) {
      result.channels.discord.error =
        err instanceof Error ? err.message : String(err);
    }
  }

  if (telegramConfigured && tgToken && tgChatId) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgChatId,
            text: formattedPayloads.telegramText,
            parse_mode: "Markdown",
            disable_web_page_preview: true,
          }),
        },
      );
      result.channels.telegram.sent = res.ok;
      if (!res.ok) result.channels.telegram.error = `HTTP ${res.status}`;
    } catch (err) {
      result.channels.telegram.error =
        err instanceof Error ? err.message : String(err);
    }
  }

  result.dispatched =
    result.channels.discord.sent || result.channels.telegram.sent;
  return result;
}
