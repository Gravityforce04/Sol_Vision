import type { Context, MiddlewareHandler } from "hono";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();
let lastPruneMs = Date.now();

function getClientIp(c: Context): string {
  const fwd = c.req.header("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return c.req.header("x-real-ip") ?? "local";
}

/**
 * In-memory per-IP rate limiter (default 90 req/min via RATE_LIMIT_RPM, or custom limit per route)
 * with periodic bucket pruning to prevent memory growth under public traffic.
 */
export function createIpRateLimiter(options?: {
  limit?: number;
  bucketPrefix?: string;
}): MiddlewareHandler {
  return async (c, next) => {
    const limit =
      options?.limit ?? Math.max(10, Number(process.env.RATE_LIMIT_RPM ?? 90));
    const prefix = options?.bucketPrefix ?? "global";
    const now = Date.now();

    // Prune expired buckets every 2 minutes
    if (now - lastPruneMs > 120_000) {
      lastPruneMs = now;
      for (const [key, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(key);
      }
    }

    const ip = `${prefix}:${getClientIp(c)}`;
    const existing = buckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (existing.count >= limit) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      c.header("Retry-After", String(retrySec));
      return c.json(
        {
          error: `Rate limit exceeded (${limit} req/min). Please wait before retrying.`,
          retryAfterSeconds: retrySec,
        },
        429,
      );
    } else {
      existing.count += 1;
    }

    await next();
  };
}

/**
 * Guards expensive upstream-triggering routes (`POST /sync`, `POST /webhooks/dispatch`, `?refresh=1`)
 * when `SYNC_SECRET` is configured in production.
 */
export function isAuthorizedSyncRequest(c: Context): boolean {
  const secret = process.env.SYNC_SECRET?.trim();
  if (!secret) return true; // Local dev convenience when SYNC_SECRET is unset
  const provided =
    c.req.header("x-sync-secret") ??
    c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
  return provided === secret;
}

/**
 * Resolves allowed CORS origins from `ALLOWED_ORIGINS` (comma-separated in production).
 */
export function resolveCorsOrigin(origin: string): string | null {
  const configured = process.env.ALLOWED_ORIGINS?.trim();
  if (!configured) return "*";
  const allowList = configured
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const normalized = origin.replace(/\/$/, "");
  return allowList.includes(normalized) ? origin : null;
}
