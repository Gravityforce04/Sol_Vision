export function CoinGeckoAttribution({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noreferrer"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: compact ? "4px 10px" : "6px 12px",
        borderRadius: "999px",
        border: "1px solid #1e293b",
        background: "#0b1220",
        color: "#cbd5e1",
        fontSize: "0.78rem",
        fontWeight: 500,
      }}
    >
      <span
        style={{
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: "#8dc63f",
          display: "inline-block",
        }}
      />
      <span>Data powered by CoinGecko API</span>
    </a>
  );
}
