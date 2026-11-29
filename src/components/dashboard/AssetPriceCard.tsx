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

export function AssetPriceCard({ ticker, forceStale = false }: AssetPriceCardProps) {
  const isStale = forceStale || ticker.isStale;
  const isUnavailable = ticker.priceUsd === null;
  const deltaNum = ticker.change24hPct !== null ? Number(ticker.change24hPct) : null;
  const isPositive = deltaNum !== null && deltaNum >= 0;

  return (
    <article className={`panel ${styles.priceCard}`}>
      <div className={styles.priceCardHeader}>
        <div>
          <span className={styles.priceSymbol}>{ticker.symbol}</span>
          <span className={styles.priceName}>{ticker.name}</span>
        </div>

        {isUnavailable ? (
          <span className="badge badge-warning">
            <AlertTriangle size={12} />
            Unavailable
          </span>
        ) : deltaNum !== null ? (
          <span className={`badge ${isPositive ? "badge-positive" : "badge-negative"}`}>
            {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            <span className="mono">{formatPercent(deltaNum)}</span>
          </span>
        ) : (
          <span className="badge">—</span>
        )}
      </div>

      <div className={`${styles.priceValue} mono`}>
        {isUnavailable ? (
          <span className="text-muted" style={{ fontSize: "1rem" }}>
            Quote unavailable
          </span>
        ) : (
          formatUsd(ticker.priceUsd)
        )}
      </div>

      <div className={styles.priceMeta}>
        <span className="mono">
          L: {ticker.low24hUsd ? formatUsd(ticker.low24hUsd) : "—"}
        </span>
        <span className="mono">
          H: {ticker.high24hUsd ? formatUsd(ticker.high24hUsd) : "—"}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.4rem",
          flexWrap: "wrap",
          fontSize: "0.7rem",
          color: "var(--text-muted)",
        }}
      >
        <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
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
