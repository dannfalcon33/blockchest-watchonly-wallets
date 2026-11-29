"use client";

import { AlertTriangle, ArrowDownRight, ArrowUpRight, Clock } from "lucide-react";
import { formatPercent, formatUsd, formatUtcTimestamp } from "@/lib/utils/format";
import type { NetworkSymbol } from "@/types/portfolio-ui";
import styles from "@/components/dashboard/DashboardComponents.module.css";

export interface MarketCardQuote {
  assetId: string;
  network: NetworkSymbol;
  symbol: string;
  name: string;
  priceUsd: string | null;
  change24hPct: string | null;
  high24hUsd: string | null;
  low24hUsd: string | null;
  quotedAt: string | null;
  source: string;
  isStale: boolean;
  fromCache?: boolean;
}

interface AssetPriceCardProps {
  ticker: MarketCardQuote;
  forceStale?: boolean;
}

function getCoinBadgeClass(symbol: string): string {
  switch (symbol.toUpperCase()) {
    case "BTC":
      return styles.coinBTC ?? "";
    case "ETH":
      return styles.coinETH ?? "";
    case "SOL":
      return styles.coinSOL ?? "";
    case "BNB":
      return styles.coinBNB ?? "";
    default:
      return "";
  }
}

function compute24hRangePct(
  priceStr: string | null,
  lowStr: string | null,
  highStr: string | null,
): number | null {
  if (!priceStr || !lowStr || !highStr) return null;
  const price = Number(priceStr);
  const low = Number(lowStr);
  const high = Number(highStr);
  if (!Number.isFinite(price) || !Number.isFinite(low) || !Number.isFinite(high)) return null;
  if (high <= low) return null;
  const raw = ((price - low) / (high - low)) * 100;
  return Math.max(0, Math.min(100, raw));
}

export function AssetPriceCard({ ticker, forceStale = false }: AssetPriceCardProps) {
  const isStale = forceStale || ticker.isStale;
  const isUnavailable = ticker.priceUsd === null;
  const deltaNum = ticker.change24hPct !== null ? Number(ticker.change24hPct) : null;
  const isPositive = deltaNum !== null && deltaNum >= 0;
  const rangePct = compute24hRangePct(ticker.priceUsd, ticker.low24hUsd, ticker.high24hUsd);

  return (
    <article className={`panel ${styles.priceCard}`}>
      <div className={styles.priceCardHeader}>
        <div className={styles.priceIdentity}>
          <span
            className={`${styles.coinBadge} ${getCoinBadgeClass(ticker.symbol)}`}
            aria-hidden="true"
          >
            {ticker.symbol.slice(0, 3).toUpperCase()}
          </span>
          <div>
            <span className={styles.priceSymbol}>{ticker.symbol}</span>
            <span className={styles.priceName}>{ticker.name}</span>
          </div>
        </div>

        {isUnavailable ? (
          <span className="badge badge-warning">
            <AlertTriangle size={12} aria-hidden="true" />
            Unavailable
          </span>
        ) : deltaNum !== null ? (
          <span className={`badge ${isPositive ? "badge-positive" : "badge-negative"}`}>
            {isPositive ? (
              <ArrowUpRight size={12} aria-hidden="true" />
            ) : (
              <ArrowDownRight size={12} aria-hidden="true" />
            )}
            <span className="mono">{formatPercent(deltaNum)}</span>
          </span>
        ) : (
          <span className="badge">—</span>
        )}
      </div>

      <div className={`${styles.priceValue} mono`}>
        {isUnavailable ? (
          <span className={styles.priceUnavailable}>Quote unavailable</span>
        ) : (
          formatUsd(ticker.priceUsd)
        )}
      </div>

      <div className={styles.rangeBlock}>
        {rangePct !== null ? (
          <div
            className={styles.rangeTrack}
            title={`Current price sits at ${rangePct.toFixed(0)}% of the 24h Low–High band`}
            aria-hidden="true"
          >
            <span className={styles.rangeFill} style={{ width: `${rangePct}%` }} />
            <span className={styles.rangeMarker} style={{ left: `${rangePct}%` }} />
          </div>
        ) : null}

        <div className={styles.priceMeta}>
          <span className="mono">
            L: {ticker.low24hUsd ? formatUsd(ticker.low24hUsd) : "—"}
          </span>
          <span className="mono">
            H: {ticker.high24hUsd ? formatUsd(ticker.high24hUsd) : "—"}
          </span>
        </div>
      </div>

      <div className={styles.priceFooter}>
        <span className={`mono ${styles.priceTimestamp}`}>
          <Clock size={11} aria-hidden="true" />
          {ticker.quotedAt ? formatUtcTimestamp(ticker.quotedAt) : "No timestamp"}
        </span>

        {isStale ? (
          <span className="badge badge-warning">Stale · {ticker.source}</span>
        ) : (
          <span className="badge">
            {ticker.source}
            {ticker.fromCache ? " · Cached" : ""}
          </span>
        )}
      </div>
    </article>
  );
}
