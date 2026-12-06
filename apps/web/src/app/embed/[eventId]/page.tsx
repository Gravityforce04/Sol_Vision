import { CoinGeckoAttribution } from "../../../components/CoinGeckoAttribution";

/**
 * Embeddable <iframe> & Shareable PNG "Volatility Story Card" route
 * for X (Twitter), newsletters, and media partners.
 */
export default async function EmbedCardPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;

  return (
    <div
      style={{
        maxWidth: "640px",
        margin: "24px auto",
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "16px",
        padding: "24px",
        display: "grid",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
          Volatility Story Card • {eventId}
        </span>
        <CoinGeckoAttribution compact />
      </div>
      <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
        Render annotated mini chart, Z-score badge, categorized root cause, source links, and a
        &quot;Download PNG&quot; export button here (Day 6 TODO).
      </p>
    </div>
  );
}
