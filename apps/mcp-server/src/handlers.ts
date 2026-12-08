/**
 * Live HTTP proxy handlers connecting MCP tool invocations to `@cvae/api`.
 */
export async function resolveAssetId(
  tokenOrAddress: string,
  apiBaseUrl: string,
): Promise<string> {
  const query = tokenOrAddress.trim().toLowerCase().replace(/^\$/, "");
  try {
    const res = await fetch(`${apiBaseUrl}/api/v1/screener`);
    if (res.ok) {
      const data = (await res.json()) as {
        assets?: Array<{
          id: string;
          symbol: string;
          coingeckoId: string;
          solanaMint?: string;
        }>;
      };
      const match = (data.assets ?? []).find(
        (a) =>
          a.id.toLowerCase() === query ||
          a.symbol.toLowerCase() === query ||
          a.coingeckoId.toLowerCase() === query ||
          (a.solanaMint && a.solanaMint.toLowerCase() === query),
      );
      if (match) return match.id;
    }
  } catch {
    // Fall back to raw query
  }
  return query;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status} on ${url}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

export async function executeMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  apiBaseUrl: string,
): Promise<unknown> {
  switch (toolName) {
    case "get_volatility_catalysts": {
      const rawToken = String(args.token_address ?? "").trim();
      if (!rawToken) throw new Error("token_address is required");
      const timeframe = String(args.timeframe ?? "24h");
      const assetId = await resolveAssetId(rawToken, apiBaseUrl);
      return fetchJson(
        `${apiBaseUrl}/api/v1/screener/${encodeURIComponent(assetId)}/volatility?window=${encodeURIComponent(timeframe)}`,
      );
    }

    case "get_upcoming_unstake_risks": {
      const chain = args.chain ? String(args.chain) : "solana";
      return fetchJson(
        `${apiBaseUrl}/api/v1/radar/upcoming?chain=${encodeURIComponent(chain)}`,
      );
    }

    case "get_volatility_dna": {
      const rawAsset = String(args.asset_id ?? "").trim();
      if (!rawAsset) throw new Error("asset_id is required");
      const days = Number(args.days ?? 90);
      const assetId = await resolveAssetId(rawAsset, apiBaseUrl);
      return fetchJson(
        `${apiBaseUrl}/api/v1/attributions/${encodeURIComponent(assetId)}/dna?days=${days}`,
      );
    }

    case "scan_solana_wallet_catalysts": {
      const wallet = String(args.wallet_address ?? "").trim();
      if (!wallet) throw new Error("wallet_address is required");
      return fetchJson(
        `${apiBaseUrl}/api/v1/solana/portfolio/${encodeURIComponent(wallet)}`,
      );
    }

    default:
      throw new Error(`Unknown MCP tool: ${toolName}`);
  }
}
