import { CATALYST_TAXONOMY } from "@cvae/shared";
import { CatalystBadge } from "../components/CatalystBadge";

export default function ScreenerPage() {
  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <section>
        <h1 style={{ fontSize: "1.75rem", marginBottom: "8px" }}>
          Live Volatility Attribution Screener
        </h1>
        <p style={{ color: "var(--muted)", maxWidth: "780px" }}>
          Monitors Solana tokens, major crypto assets, and Solana tokenized stocks/commodities (RWAs)
          for statistically abnormal moves (|Z| &gt; 2.5 or volume &gt; 3x 7d MA) and pairs each
          anomaly with its grounded root cause.
        </p>
      </section>

      <section
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        {(Object.keys(CATALYST_TAXONOMY) as Array<keyof typeof CATALYST_TAXONOMY>).map(
          (tag) => (
            <CatalystBadge key={tag} tag={tag} />
          ),
        )}
      </section>

      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "20px",
        }}
      >
        <h2 style={{ fontSize: "1.1rem", marginBottom: "8px" }}>
          Screener Feed (Scaffold Ready)
        </h2>
        <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          Connect this view to <code>GET /api/v1/screener</code> and{" "}
          <code>GET /api/v1/attributions</code> once live CoinGecko Analyst API ingestion is
          enabled. Includes tabs for <strong>All Assets</strong>, <strong>Solana Tokens</strong>,{" "}
          <strong>Major Crypto</strong>, <strong>Tokenized RWAs</strong>, and{" "}
          <strong>My Solana Wallet</strong>.
        </p>
      </section>
    </div>
  );
}
