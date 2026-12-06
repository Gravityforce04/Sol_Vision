import { CoinGeckoAttribution } from "../../../components/CoinGeckoAttribution";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: "1.6rem", textTransform: "uppercase" }}>{id}</h1>
          <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            Annotated Volatility Chart, Catalyst Timeline &amp; 90-Day Volatility DNA
          </p>
        </div>
        <CoinGeckoAttribution compact />
      </div>

      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "24px",
          minHeight: "320px",
        }}
      >
        <h2 style={{ fontSize: "1rem", marginBottom: "8px" }}>
          TradingView Lightweight Charts Canvas (TODO — Day 5)
        </h2>
        <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          Candlesticks from CoinGecko OHLCV with clickable catalyst markers pinned directly onto
          anomaly candles.
        </p>
      </section>

      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "20px",
        }}
      >
        <h2 style={{ fontSize: "1rem", marginBottom: "8px" }}>
          Volatility DNA Fingerprint (90-Day Historical Attribution Breakdown)
        </h2>
        <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          Wired to <code>GET /api/v1/attributions/{id}/dna</code>.
        </p>
      </section>
    </div>
  );
}
