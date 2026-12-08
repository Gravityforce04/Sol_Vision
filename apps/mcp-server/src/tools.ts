/**
 * MCP Tool definitions exposed to Claude Desktop, Cursor, and autonomous Solana trading agents.
 * Matches Blueprint Section 4.2.
 */
export interface McpToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolSpec[] = [
  {
    name: "get_volatility_catalysts",
    description:
      "Return detected volatility anomalies (|Z| > 2.5 or volume > 3x 7d MA) and their grounded root-cause catalyst attribution for a token or Solana mint address.",
    inputSchema: {
      type: "object",
      properties: {
        token_address: {
          type: "string",
          description: "CoinGecko asset ID, ticker symbol, or Solana SPL mint address.",
        },
        timeframe: {
          type: "string",
          enum: ["1h", "4h", "24h", "7d", "1m", "3m", "1y", "max"],
          default: "24h",
        },
      },
      required: ["token_address"],
    },
  },
  {
    name: "get_upcoming_unstake_risks",
    description:
      "Return forward-looking 72h catalyst risk events including Solana epoch stake deactivation boundaries, token unlock cliffs, and scheduled protocol upgrades.",
    inputSchema: {
      type: "object",
      properties: {
        chain: {
          type: "string",
          default: "solana",
          description: "Target chain filter (e.g. solana, bitcoin, ethereum, global).",
        },
      },
    },
  },
  {
    name: "get_volatility_dna",
    description:
      "Return the historical Volatility DNA breakdown showing what share of an asset's >5% moves were driven by each catalyst category over the last 90 days.",
    inputSchema: {
      type: "object",
      properties: {
        asset_id: {
          type: "string",
          description: "Asset ID (e.g. solana, bitcoin, zcash, tslax).",
        },
        days: {
          type: "number",
          default: 90,
        },
      },
      required: ["asset_id"],
    },
  },
  {
    name: "scan_solana_wallet_catalysts",
    description:
      "Inspect a Solana wallet's SPL token holdings via Helius RPC and return active volatility catalyst alerts and upcoming unlock/upgrade risks.",
    inputSchema: {
      type: "object",
      properties: {
        wallet_address: {
          type: "string",
          description: "Solana public key (base58).",
        },
      },
      required: ["wallet_address"],
    },
  },
];
