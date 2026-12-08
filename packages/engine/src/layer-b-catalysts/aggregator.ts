import type { RawCatalystEvent, UpcomingRiskEvent } from "@cvae/shared";
import type { CatalystProvider } from "./types.js";

const STOPWORDS = new Set([
  "the", "a", "an", "in", "on", "to", "of", "for", "is", "are", "was", "were",
  "as", "at", "by", "with", "from", "and", "or", "but", "after", "amid", "over",
  "says", "say", "new", "its", "their", "this", "that", "into", "about", "as",
]);

function normalizeUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
}

function tokenizeTitle(title: string): Set<string> {
  const cleaned = title
    .replace(/^\[upcoming[^\]]*\]\s*/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ");
  const tokens = new Set<string>();
  for (const w of cleaned.split(/\s+/)) {
    if (w.length >= 3 && !STOPWORDS.has(w)) {
      tokens.add(w);
    }
  }
  return tokens;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function eventQuality(ev: RawCatalystEvent): number {
  return (ev.imageUrl ? 0.35 : 0) + ev.authorityScore + (ev.summary.length > 80 ? 0.1 : 0);
}

/**
 * Deduplicates news/catalyst events across providers using:
 * 1. Exact ID match
 * 2. Normalized canonical URL match
 * 3. Title Jaccard token similarity (>= 0.52) within 48 hours
 */
export function deduplicateCatalystEvents(
  events: RawCatalystEvent[],
): RawCatalystEvent[] {
  const sorted = [...events].sort((a, b) => {
    const qDiff = eventQuality(b) - eventQuality(a);
    if (Math.abs(qDiff) > 0.05) return qDiff;
    return Date.parse(b.occurredAt) - Date.parse(a.occurredAt);
  });

  const kept: Array<{
    event: RawCatalystEvent;
    normUrl: string | null;
    tokens: Set<string>;
    ts: number;
  }> = [];
  const seenIds = new Set<string>();

  for (const ev of sorted) {
    if (seenIds.has(ev.id)) continue;
    const normUrl = normalizeUrl(ev.sourceUrl);
    const tokens = tokenizeTitle(ev.title);
    const ts = Date.parse(ev.occurredAt) || Date.now();

    const isDuplicate = kept.some((existing) => {
      if (normUrl && existing.normUrl && normUrl === existing.normUrl) {
        return true;
      }
      if (Math.abs(ts - existing.ts) > 48 * 3600_000) {
        return false;
      }
      return jaccardSimilarity(tokens, existing.tokens) >= 0.52;
    });

    if (!isDuplicate) {
      seenIds.add(ev.id);
      kept.push({ event: ev, normUrl, tokens, ts });
    }
  }

  return kept
    .map((k) => k.event)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

/**
 * Runs all configured Layer B CatalystProviders in parallel,
 * isolating individual provider failures and deduplicating results semantically.
 */
export class CatalystAggregator {
  constructor(private readonly providers: CatalystProvider[]) {}

  async fetchAllRecentEvents(): Promise<RawCatalystEvent[]> {
    const settled = await Promise.allSettled(
      this.providers.map((p) => p.fetchRecentEvents()),
    );

    const raw: RawCatalystEvent[] = [];
    for (const res of settled) {
      if (res.status === "fulfilled") raw.push(...res.value);
    }

    return deduplicateCatalystEvents(raw);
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
