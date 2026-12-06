import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Verifies live connectivity for CoinGecko, Helius/Solana RPC, and Gemini API keys
 * configured in `.env.local` or `.env`. Never prints secret key values.
 */
function loadEnvFiles() {
  for (const name of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), name);
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        !(val.startsWith('"') && val.endsWith('"')) &&
        !(val.startsWith("'") && val.endsWith("'"))
      ) {
        const hashIdx = val.indexOf(" #");
        if (hashIdx >= 0) val = val.slice(0, hashIdx).trim();
      } else {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined && val.length > 0) {
        process.env[key] = val;
      }
    }
  }
}

function isPlaceholder(val?: string): boolean {
  return !val || val.trim() === "" || val.startsWith("your_");
}

async function testCoinGecko() {
  const apiKey = process.env.COINGECKO_API_KEY;
  const tier = process.env.COINGECKO_API_TIER ?? "pro";
  const configuredBase = process.env.COINGECKO_BASE_URL;

  if (isPlaceholder(apiKey)) {
    return { service: "CoinGecko API", ok: false, detail: "COINGECKO_API_KEY is missing or placeholder" };
  }

  const baseUrl =
    configuredBase ||
    (tier === "demo"
      ? "https://api.coingecko.com/api/v3"
      : "https://pro-api.coingecko.com/api/v3");
  const headerName = tier === "demo" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";

  const t0 = Date.now();
  try {
    const res = await fetch(`${baseUrl}/ping`, {
      headers: { Accept: "application/json", [headerName]: apiKey! },
    });
    const text = await res.text();
    if (res.ok) {
      return {
        service: `CoinGecko API (${tier})`,
        ok: true,
        status: res.status,
        ms: Date.now() - t0,
        detail: text.slice(0, 140),
      };
    }

    // If pro failed with 400/401/403, probe demo endpoint to diagnose tier mismatch
    let hint = "";
    if (tier !== "demo") {
      const demoRes = await fetch("https://api.coingecko.com/api/v3/ping", {
        headers: { Accept: "application/json", "x-cg-demo-api-key": apiKey! },
      }).catch(() => null);
      if (demoRes?.ok) {
        hint =
          " | DIAGNOSIS: Your key works on the DEMO endpoint! Set COINGECKO_API_TIER=demo and COINGECKO_BASE_URL=https://api.coingecko.com/api/v3 in .env.local";
      }
    }

    return {
      service: `CoinGecko API (${tier})`,
      ok: false,
      status: res.status,
      ms: Date.now() - t0,
      detail: `${text.slice(0, 180)}${hint}`,
    };
  } catch (err) {
    return {
      service: `CoinGecko API (${tier})`,
      ok: false,
      ms: Date.now() - t0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function testHeliusSolanaRpc() {
  const heliusKey = process.env.HELIUS_API_KEY;
  let rpcUrl = process.env.SOLANA_RPC_URL;

  if (isPlaceholder(rpcUrl) && !isPlaceholder(heliusKey)) {
    rpcUrl = `https://mainnet.helius-rpc.com/?api-key=${heliusKey}`;
  }

  if (isPlaceholder(rpcUrl) || rpcUrl!.includes("your_helius_api_key")) {
    return {
      service: "Helius / Solana RPC",
      ok: false,
      detail: "HELIUS_API_KEY or SOLANA_RPC_URL is missing or placeholder",
    };
  }

  const t0 = Date.now();
  try {
    const res = await fetch(rpcUrl!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getEpochInfo" }),
    });
    const data = (await res.json()) as {
      result?: { epoch: number; slotIndex: number; slotsInEpoch: number };
      error?: { message?: string; code?: number };
    };
    if (!res.ok || data.error) {
      return {
        service: "Helius / Solana RPC",
        ok: false,
        status: res.status,
        ms: Date.now() - t0,
        detail: data.error?.message ?? `HTTP ${res.status}`,
      };
    }

    const ep = data.result!;
    const pct = ((ep.slotIndex / ep.slotsInEpoch) * 100).toFixed(1);
    return {
      service: "Helius / Solana RPC",
      ok: true,
      status: res.status,
      ms: Date.now() - t0,
      detail: `Connected — Epoch ${ep.epoch} (${pct}% complete, slot ${ep.slotIndex}/${ep.slotsInEpoch})`,
    };
  } catch (err) {
    return {
      service: "Helius / Solana RPC",
      ok: false,
      ms: Date.now() - t0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function testGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  if (isPlaceholder(apiKey)) {
    return { service: "Gemini API", ok: false, detail: "GEMINI_API_KEY is missing or placeholder" };
  }

  const t0 = Date.now();
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey!)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Respond with JSON: {"status":"ok"}' }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 32 },
      }),
    });
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string; status?: string };
    };

    if (!res.ok || data.error) {
      return {
        service: `Gemini API (${model})`,
        ok: false,
        status: res.status,
        ms: Date.now() - t0,
        detail: data.error?.message ?? `HTTP ${res.status}`,
      };
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return {
      service: `Gemini API (${model})`,
      ok: true,
      status: res.status,
      ms: Date.now() - t0,
      detail: `Model replied: ${text.replace(/\s+/g, " ").slice(0, 120)}`,
    };
  } catch (err) {
    return {
      service: `Gemini API (${model})`,
      ok: false,
      ms: Date.now() - t0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main() {
  loadEnvFiles();
  console.log("=== Testing API Key Connections (secrets redacted) ===\n");
  const results = await Promise.all([
    testCoinGecko(),
    testHeliusSolanaRpc(),
    testGemini(),
  ]);

  let allOk = true;
  for (const r of results) {
    const icon = r.ok ? "PASS" : "FAIL";
    const latency = "ms" in r && r.ms !== undefined ? ` (${r.ms}ms)` : "";
    console.log(`[${icon}] ${r.service}${latency}: ${r.detail}`);
    if (!r.ok) allOk = false;
  }

  console.log("");
  process.exit(allOk ? 0 : 1);
}

main();
