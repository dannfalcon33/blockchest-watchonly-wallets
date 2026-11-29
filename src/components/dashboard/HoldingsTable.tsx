"use client";

import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatQuantity, formatUsd, formatUtcTimestamp, shortenAddress } from "@/lib/utils/format";
import type { ConsolidatedHoldingDto } from "@/services/portfolio/valuation";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface HoldingsTableProps {
  holdings: readonly ConsolidatedHoldingDto[];
  title?: string;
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

export function HoldingsTable({ holdings, title = "Asset Holdings" }: HoldingsTableProps) {
  const { hideBalances } = usePreferences();

  return (
    <section className="panel" aria-label={title}>
      <div className="section-heading">
        <div className={styles.sectionTitleGroup}>
          <span className={styles.sectionSlash} aria-hidden="true" />
          <h2 className="section-title">{title}</h2>
        </div>
        <span className="badge mono">
          {holdings.length} {holdings.length === 1 ? "asset" : "assets"}
        </span>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Network</th>
              <th className="text-right">Quantity</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Value (USD)</th>
              <th className="text-right">Weight</th>
              <th className="text-right">Source / Quote</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((asset) => {
              const isUnpriced = asset.priceUsd === null || asset.valueUsd === null;
              const pctNum = asset.allocationPct ? Number(asset.allocationPct) : null;
              const clampedPct =
                pctNum !== null && Number.isFinite(pctNum)
                  ? Math.max(0, Math.min(100, pctNum))
                  : null;

              return (
                <tr key={`${asset.network}:${asset.assetId}`}>
                  <td>
                    <div className={styles.assetCell}>
                      <span
                        className={`${styles.coinBadge} ${getCoinBadgeClass(asset.symbol)}`}
                        aria-hidden="true"
                      >
                        {asset.symbol.slice(0, 3).toUpperCase()}
                      </span>
                      <div className={styles.assetMeta}>
                        <strong className={styles.assetSymbol}>{asset.symbol}</strong>
                        <span className={styles.assetSub}>
                          {asset.name}
                          {asset.contractAddress
                            ? ` · ${shortenAddress(asset.contractAddress, 6, 4)}`
                            : " · Native"}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge mono">{asset.network}</span>
                  </td>
                  <td className="text-right mono">
                    {formatQuantity(asset.quantity, { hidden: hideBalances })}
                  </td>
                  <td className="text-right mono">
                    {isUnpriced ? (
                      <span className="badge badge-warning">Unpriced</span>
                    ) : (
                      formatUsd(asset.priceUsd)
                    )}
                  </td>
                  <td className="text-right mono">
                    {isUnpriced ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <strong>{formatUsd(asset.valueUsd, { hidden: hideBalances })}</strong>
                    )}
                  </td>
                  <td className="text-right mono">
                    {asset.allocationPct ? (
                      <div className={styles.weightCell}>
                        <span>{asset.allocationPct}%</span>
                        {clampedPct !== null ? (
                          <span className={styles.weightTrack} aria-hidden="true">
                            <span
                              className={styles.weightFill}
                              style={{ width: `${clampedPct}%` }}
                            />
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`text-right mono ${styles.sourceCell}`}>
                    {asset.source}
                    {asset.priceTimestamp ? ` · ${formatUtcTimestamp(asset.priceTimestamp)}` : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
