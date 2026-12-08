"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface SolanaBrowserWallet {
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  disconnect?: () => Promise<void>;
}

declare global {
  interface Window {
    solana?: SolanaBrowserWallet;
    solflare?: SolanaBrowserWallet;
  }
}

interface WalletContextValue {
  walletAddress: string | null;
  connecting: boolean;
  error: string | null;
  connectBrowserWallet: () => Promise<string | null>;
  setManualAddress: (addr: string) => void;
  disconnectWallet: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connectBrowserWallet = useCallback(async (): Promise<string | null> => {
    setConnecting(true);
    setError(null);
    try {
      const provider =
        typeof window !== "undefined" ? window.solana ?? window.solflare : undefined;
      if (!provider) {
        setError("No Phantom/Solflare extension found. Paste a Solana address below.");
        return null;
      }
      const resp = await provider.connect();
      const pubkey = resp.publicKey.toString();
      setWalletAddress(pubkey);
      return pubkey;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet connection cancelled");
      return null;
    } finally {
      setConnecting(false);
    }
  }, []);

  const setManualAddress = useCallback((addr: string) => {
    const trimmed = addr.trim();
    if (!trimmed) return;
    setError(null);
    setWalletAddress(trimmed);
  }, []);

  const disconnectWallet = useCallback(() => {
    const provider =
      typeof window !== "undefined" ? window.solana ?? window.solflare : undefined;
    if (provider?.disconnect) {
      void provider.disconnect().catch(() => {});
    }
    setWalletAddress(null);
    setError(null);
  }, []);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        connecting,
        error,
        connectBrowserWallet,
        setManualAddress,
        disconnectWallet,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useSolanaWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useSolanaWallet must be used inside WalletProvider");
  }
  return ctx;
}
