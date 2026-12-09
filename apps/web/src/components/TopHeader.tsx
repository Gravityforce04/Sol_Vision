"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import TechText from "./TechText";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { useSolanaWallet } from "./WalletContext";

type MenuKey = "product" | "screener" | "news" | null;

interface MegaItem {
  title: string;
  description: string;
  href: string;
  icon: string;
  badge?: string;
}

const PRODUCT_ITEMS: MegaItem[] = [
  {
    title: "Web App",
    description:
      "Full-spectrum volatility screener, News Hub, TradingView charts & 90-day DNA dashboard.",
    href: "/?product=web#products",
    icon: "▣",
    badge: "dashboard.tsx",
  },
  {
    title: "Chrome Extension",
    description:
      "Compact 400px MV3 popup with live per-asset price charts and floating cashtag overlays.",
    href: "/?product=extension#products",
    icon: "◫",
    badge: "popup.tsx",
  },
  {
    title: "REST API",
    description:
      "Sub-second Hono JSON endpoints for volatility stats, catalysts, DNA & Solana wallets.",
    href: "/?product=api#products",
    icon: "⌘",
    badge: "screener.sh",
  },
  {
    title: "MCP Server",
    description:
      "Native Model Context Protocol stdio server exposing 4 live attribution tools for AI agents.",
    href: "/?product=mcp#products",
    icon: "◈",
    badge: "solvision.mcp.ts",
  },
];

const PRODUCT_SIDEBAR = [
  { label: "Interactive API Reference", href: "/api-reference?mode=api", icon: "⌘" },
  { label: "MCP Agent Prompt Playground", href: "/api-reference?mode=mcp", icon: "◈" },
  { label: "Launch Live Screener", href: "/screener?tab=all", icon: "▤" },
];

const SCREENER_ITEMS: MegaItem[] = [
  {
    title: "All Assets",
    description:
      "Full 30-asset universe sorted by Market Cap with real-time Z-scores and grounded catalysts.",
    href: "/screener?tab=all",
    icon: "▤",
    badge: "Default • MCap",
  },
  {
    title: "Solana Tokens",
    description:
      "20 Solana DeFi, LST, DePIN & meme assets tracked for on-chain volatility and epoch flows.",
    href: "/screener?tab=solana_token",
    icon: "◎",
  },
  {
    title: "Tokenized RWAs",
    description:
      "Solana tokenized stocks, ETFs & gold (NVDAx, TSLAx, SPYx, PAXG, XAUT) with 3.5% shock alerts.",
    href: "/screener?tab=tokenized_rwa",
    icon: "◆",
    badge: "Solana RWA",
  },
  {
    title: "My Assets",
    description:
      "Scan your connected Solana wallet's SPL balances via Helius RPC for active catalysts.",
    href: "/screener?tab=wallet",
    icon: "◉",
  },
];

const SCREENER_SIDEBAR = [
  { label: "Major Crypto L1s (BTC, ETH, ZEC)", href: "/screener?tab=major_crypto", icon: "◈" },
  { label: "72h Forward Risk Radar", href: "/radar", icon: "◎" },
  { label: "API Reference", href: "/api-reference", icon: "⌘" },
];

const NEWS_ITEMS: MegaItem[] = [
  {
    title: "Quantum / Cryptography",
    description:
      "Elliptic curve (ECC/ECDSA), RSA encryption & post-quantum threat headlines affecting L1s & ZEC.",
    href: "/news?theme=quantum_cryptography",
    icon: "⚛",
  },
  {
    title: "Macro Rates & Policy",
    description:
      "FOMC rate decisions, CPI inflation prints, tariffs & global liquidity headlines.",
    href: "/news?theme=macro_rates",
    icon: "⏣",
  },
  {
    title: "AI / Equities & Tech",
    description:
      "NVIDIA, semiconductors & US equity selloffs transmitted to NVDAx, TSLAx & AI tokens.",
    href: "/news?theme=ai_equities_tech",
    icon: "◈",
  },
  {
    title: "DeFi TVL & Liquidity",
    description:
      "Systemic DeFi TVL contractions, cascading liquidations & stablecoin outflows.",
    href: "/news?theme=defi_liquidity_tvl",
    icon: "≋",
  },
  {
    title: "Solana Ecosystem",
    description:
      "Solana validator releases (Agave, Firedancer, Alpenglow), DEX volume & ecosystem updates.",
    href: "/news?theme=solana_ecosystem",
    icon: "◎",
  },
  {
    title: "Institutional & ETF",
    description:
      "SEC rulings, ETF inflows/outflows & corporate public treasury positioning.",
    href: "/news?theme=regulatory_etf",
    icon: "⚖",
  },
];

const NEWS_SIDEBAR = [
  { label: "Chain & Protocol Upgrades", href: "/news?category=CHAIN_UPGRADE", icon: "✳" },
  { label: "Unstake & TVL Liquidity", href: "/news?category=UNSTAKE_PRESSURE", icon: "≋" },
  { label: "Whale & Treasury Flows", href: "/news?category=WHALE_EXIT", icon: "◉" },
  { label: "Upcoming News & Upgrades", href: "/news?category=MACRO_MILESTONE", icon: "⊞" },
];

export function TopHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    walletAddress,
    connecting,
    error: walletError,
    connectBrowserWallet,
    setManualAddress,
    disconnectWallet,
  } = useSolanaWallet();

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpenMenu(null), 150);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleOpen = (key: MenuKey) => {
    cancelClose();
    setWalletOpen(false);
    setOpenMenu(key);
  };

  const handleConnectClick = async () => {
    const pubkey = await connectBrowserWallet();
    if (pubkey) {
      setWalletOpen(false);
      router.push("/screener?tab=wallet");
    }
  };

  const handleManualSubmit = () => {
    if (!manualInput.trim()) return;
    setManualAddress(manualInput);
    setManualInput("");
    setWalletOpen(false);
    router.push("/screener?tab=wallet");
  };

  const activeItems =
    openMenu === "product"
      ? PRODUCT_ITEMS
      : openMenu === "screener"
        ? SCREENER_ITEMS
        : NEWS_ITEMS;
  const activeSidebar =
    openMenu === "product"
      ? PRODUCT_SIDEBAR
      : openMenu === "screener"
        ? SCREENER_SIDEBAR
        : NEWS_SIDEBAR;
  const leftHeading =
    openMenu === "product"
      ? "SolVision Products"
      : openMenu === "screener"
        ? "Screener Views"
        : "News by Narrative Theme";
  const rightHeading =
    openMenu === "product"
      ? "Try It Live"
      : openMenu === "screener"
        ? "More Tools"
        : "Filter by Catalyst Type";

  return (
    <header
      onMouseLeave={scheduleClose}
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
        background: "rgba(5, 7, 13, 0.86)",
        backdropFilter: "blur(16px)",
      }}
    >
      <div className="app-header-inner">
        {/* Left: SolVision TechText (time-based sweep only) + 3 Nav Items */}
        <div className="app-header-left">
          <Link
            href="/"
            aria-label="SolVision Home"
            className="app-brand-link"
          >
            <TechText
              text="SolVision"
              fontWeight={600}
              fontSize={32}
              reveal="letter"
              dashLength={4}
              dashGap={2}
              specks={15}
              intro="none"
              introDuration={2}
              clickKick={false}
              guides={false}
              fontFamily=""
              letterSpacing={-0.05}
              accentColor="currentColor"
              reach={200}
              softness={0.7}
              lineStyle="dashed"
              strokeWidth={1.5}
              speed={1}
              bounce={0.4}
              selection
              labels
              color="currentColor"
              align="left"
              draggable={false}
              sweep
            />
          </Link>

          <nav
            style={{
              display: "flex",
              alignItems: "center",
              gap: "24px",
              fontSize: "0.9rem",
              fontWeight: 500,
            }}
          >
            <Link
              href="/#products"
              className={`sphere-nav-item ${openMenu === "product" || pathname === "/" || pathname === "/products" ? "active" : ""}`}
              onMouseEnter={() => handleOpen("product")}
              onClick={() => setOpenMenu(null)}
            >
              <span>Product</span>
              <span className="sphere-nav-dot" />
            </Link>

            <Link
              href="/screener?tab=all"
              className={`sphere-nav-item ${openMenu === "screener" || pathname === "/screener" ? "active" : ""}`}
              onMouseEnter={() => handleOpen("screener")}
              onClick={() => setOpenMenu(null)}
            >
              <span>Screener</span>
              <span className="sphere-nav-dot" />
            </Link>

            <Link
              href="/news"
              className={`sphere-nav-item ${openMenu === "news" || pathname === "/news" ? "active" : ""}`}
              onMouseEnter={() => handleOpen("news")}
              onClick={() => setOpenMenu(null)}
            >
              <span>News Hub</span>
              <span className="sphere-nav-dot" />
            </Link>

            <Link
              href="/assets/solana"
              className={`sphere-nav-item ${pathname.startsWith("/assets") ? "active" : ""}`}
              onMouseEnter={() => setOpenMenu(null)}
            >
              <span>Deep Dive</span>
              <span className="sphere-nav-dot" />
            </Link>

            <Link
              href="/api-reference"
              className={`sphere-nav-item ${pathname === "/api-reference" ? "active" : ""}`}
              onMouseEnter={() => setOpenMenu(null)}
            >
              <span>API Reference</span>
              <span className="sphere-nav-dot" />
            </Link>
          </nav>
        </div>

        {/* Right: Data powered by CoinGecko API (left) + Connect Wallet (right) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            position: "relative",
          }}
        >
          <CoinGeckoAttribution compact />

          <button
            type="button"
            className={walletAddress ? "btn" : "btn btn-primary"}
            style={{ padding: "6px 12px", fontSize: "0.8rem" }}
            onClick={() => {
              setOpenMenu(null);
              setWalletOpen((prev) => !prev);
            }}
          >
            {walletAddress ? (
              <>
                <span style={{ color: "#14f195" }}>◎</span>
                <span className="tabular">
                  {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                </span>
              </>
            ) : (
              <span>Connect Wallet</span>
            )}
          </button>

          {/* Connect Wallet Popover */}
          {walletOpen && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 10px)",
                right: 0,
                width: "320px",
                background: "rgba(9, 13, 24, 0.96)",
                backdropFilter: "blur(20px)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
                borderRadius: "12px",
                padding: "16px",
                boxShadow: "0 24px 60px rgba(0, 0, 0, 0.78)",
                display: "grid",
                gap: "12px",
                zIndex: 60,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "0.9rem", color: "#ffffff" }}>
                  Solana Wallet Connection
                </strong>
                <button
                  type="button"
                  onClick={() => setWalletOpen(false)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#94a3b8",
                    cursor: "pointer",
                    fontSize: "0.9rem",
                  }}
                >
                  ✕
                </button>
              </div>

              {walletAddress ? (
                <div style={{ display: "grid", gap: "10px" }}>
                  <div
                    className="tabular"
                    style={{
                      fontSize: "0.78rem",
                      color: "#cbd5e1",
                      background: "rgba(255,255,255,0.05)",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      wordBreak: "break-all",
                    }}
                  >
                    {walletAddress}
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <Link
                      href="/screener?tab=wallet"
                      className="btn btn-primary"
                      style={{ flex: 1, justifyContent: "center", fontSize: "0.8rem" }}
                      onClick={() => setWalletOpen(false)}
                    >
                      Scan My Assets
                    </Link>
                    <button
                      type="button"
                      className="btn"
                      style={{ fontSize: "0.8rem" }}
                      onClick={() => {
                        disconnectWallet();
                        setWalletOpen(false);
                      }}
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ justifyContent: "center" }}
                    disabled={connecting}
                    onClick={() => void handleConnectClick()}
                  >
                    {connecting ? "Connecting..." : "Connect Phantom / Solflare"}
                  </button>

                  <div style={{ fontSize: "0.74rem", color: "#94a3b8", textAlign: "center" }}>
                    — or scan any Solana address —
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="Base58 public address..."
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleManualSubmit();
                      }}
                      style={{ flex: 1, fontSize: "0.8rem", padding: "6px 10px" }}
                    />
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: "6px 10px", fontSize: "0.8rem" }}
                      onClick={handleManualSubmit}
                    >
                      Use
                    </button>
                  </div>

                  {walletError && (
                    <div style={{ fontSize: "0.75rem", color: "#fca5a5" }}>
                      {walletError}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Dark Glass Sphere-Style Mega-Dropdown Panel */}
        {openMenu && (
          <div
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className="sphere-dropdown"
          >
            <div className="sphere-dropdown-main">
              <div className="sphere-dropdown-label">{leftHeading}</div>
              <div className="sphere-dropdown-grid">
                {activeItems.map((item, idx) => (
                  <Link
                    key={item.title}
                    href={item.href}
                    onClick={() => setOpenMenu(null)}
                    className={`sphere-dropdown-card ${(idx + 1) % 3 !== 0 ? "with-divider" : ""}`}
                  >
                    <div className="sphere-dropdown-icon">{item.icon}</div>
                    <div className="sphere-dropdown-title">{item.title}</div>
                    <p className="sphere-dropdown-desc">{item.description}</p>
                    {item.badge && (
                      <span className="sphere-dropdown-pill">{item.badge}</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>

            <div className="sphere-dropdown-side">
              <div className="sphere-dropdown-label">{rightHeading}</div>
              <div style={{ display: "grid", gap: "10px", marginTop: "16px" }}>
                {activeSidebar.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setOpenMenu(null)}
                    className="sphere-side-link"
                  >
                    <span className="sphere-side-icon">{link.icon}</span>
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
