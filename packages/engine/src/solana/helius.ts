export interface SolanaEpochSummary {
  epoch: number;
  slotIndex: number;
  slotsInEpoch: number;
  progressPct: number;
  estimatedHoursRemaining: number;
  estimatedEpochEndIso: string;
}

export interface SolanaTokenBalance {
  mint: string;
  amountUi: number;
  decimals: number;
}

/**
 * Helius / Solana JSON-RPC client powering Solana-native features:
 * - Epoch countdown & unstake boundary tracking
 * - Wallet SPL token holdings for Portfolio Catalyst Scanning
 */
export class HeliusSolanaClient {
  private readonly rpcUrl: string;

  constructor(rpcUrl: string) {
    this.rpcUrl = rpcUrl;
  }

  private async rpcCall<T>(method: string, params: unknown[] = []): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
      });
    } catch {
      throw new Error(`Solana RPC network error on ${method}`);
    }

    if (!res.ok) {
      throw new Error(`Solana RPC error ${res.status} on ${method}`);
    }

    const payload = (await res.json()) as {
      result?: T;
      error?: { message?: string };
    };

    if (payload.error) {
      throw new Error(payload.error.message ?? `RPC error in ${method}`);
    }

    return payload.result as T;
  }

  /**
   * Fetches live Solana epoch progress and estimates hours until the next epoch boundary
   * (when deactivating stake unlocks and becomes liquid).
   */
  async getEpochSummary(): Promise<SolanaEpochSummary> {
    const info = await this.rpcCall<{
      epoch: number;
      slotIndex: number;
      slotsInEpoch: number;
    }>("getEpochInfo");

    const remainingSlots = Math.max(0, info.slotsInEpoch - info.slotIndex);
    // ~0.4s average Solana slot time
    const estimatedSecondsRemaining = remainingSlots * 0.4;
    const estimatedHoursRemaining = Number(
      (estimatedSecondsRemaining / 3600).toFixed(2),
    );
    const progressPct = Number(
      ((info.slotIndex / info.slotsInEpoch) * 100).toFixed(2),
    );

    return {
      epoch: info.epoch,
      slotIndex: info.slotIndex,
      slotsInEpoch: info.slotsInEpoch,
      progressPct,
      estimatedHoursRemaining,
      estimatedEpochEndIso: new Date(
        Date.now() + estimatedSecondsRemaining * 1000,
      ).toISOString(),
    };
  }

  /**
   * Fetches SPL token holdings for a connected Solana wallet address.
   */
  async getWalletSplBalances(walletAddress: string): Promise<SolanaTokenBalance[]> {
    const response = await this.rpcCall<{
      value: Array<{
        account: {
          data: {
            parsed: {
              info: {
                mint: string;
                tokenAmount: {
                  uiAmount: number | null;
                  decimals: number;
                };
              };
            };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [
      walletAddress,
      { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
      { encoding: "jsonParsed" },
    ]);

    return response.value
      .map((entry) => {
        const info = entry.account.data.parsed.info;
        return {
          mint: info.mint,
          amountUi: info.tokenAmount.uiAmount ?? 0,
          decimals: info.tokenAmount.decimals,
        };
      })
      .filter((token) => token.amountUi > 0);
  }
}
