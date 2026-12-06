import { MCP_TOOLS } from "./tools.js";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://localhost:4000";

/**
 * MCP Server entry point scaffold.
 * Day 8 TODO: Wire `@modelcontextprotocol/sdk` StdioServerTransport handlers
 * to proxy each tool call directly to `@cvae/api`.
 */
async function main() {
  console.error(
    `[cvae-mcp-server] Ready (${MCP_TOOLS.length} tools registered, API=${API_BASE_URL})`,
  );
  console.error(
    `[cvae-mcp-server] Tools: ${MCP_TOOLS.map((t) => t.name).join(", ")}`,
  );
}

main().catch((err) => {
  console.error("[cvae-mcp-server] Fatal error:", err);
  process.exit(1);
});
