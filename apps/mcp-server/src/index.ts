import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { executeMcpTool } from "./handlers.js";
import { MCP_TOOLS } from "./tools.js";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://localhost:4000";

const server = new Server(
  {
    name: "crypto-volatility-attribution-engine",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: MCP_TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: rawArgs } = request.params;
  const args = (rawArgs ?? {}) as Record<string, unknown>;

  try {
    const data = await executeMcpTool(name, args, API_BASE_URL);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(data, null, 2),
        },
      ],
    };
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Error executing ${name}: ${err instanceof Error ? err.message : String(err)}`,
        },
      ],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `[cvae-mcp-server] Connected via stdio (${MCP_TOOLS.length} tools, API=${API_BASE_URL})`,
  );
}

main().catch((err) => {
  console.error("[cvae-mcp-server] Fatal error:", err);
  process.exit(1);
});
