export default function RiskRadarPage() {
  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <section>
        <h1 style={{ fontSize: "1.6rem", marginBottom: "6px" }}>
          72-Hour Forward Catalyst Risk Radar
        </h1>
        <p style={{ color: "var(--muted)" }}>
          Tracks upcoming Solana epoch unstake boundaries (via Helius RPC), token unlock cliffs,
          scheduled Solana protocol upgrades (Alpenglow / Firedancer), and macro events (FOMC/CPI).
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
        <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
          Wired to <code>GET /api/v1/radar/upcoming</code>.
        </p>
      </section>
    </div>
  );
}
