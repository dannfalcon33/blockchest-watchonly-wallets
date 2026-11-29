"use client";

import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatQuantity, formatUsd, formatUtcTimestamp, shortenAddress } from "@/lib/utils/format";
import type { ConsolidatedHoldingDto } from "@/services/portfolio/valuation";

interface HoldingsTableProps {
  holdings: readonly ConsolidatedHoldingDto[];
  title?: string;
}

export function HoldingsTable({ holdings, title = "Asset Holdings" }: HoldingsTableProps) {
  const { hideBalances } = usePreferences();

  return (
    <section className="panel" aria-label={title}>
      <div className="section-heading">
        <h2 className="section-title">{title}</h2>
        <span className="badge">{holdings.length} asset(s)</span>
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

              return (
                <tr key={`${asset.network}:${asset.assetId}`}>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                      <strong>{asset.symbol}</strong>
                      <span className="text-muted" style={{ fontSize: "0.78rem" }}>
                        {asset.name}
                        {asset.contractAddress
                          ? ` · ${shortenAddress(asset.contractAddress, 6, 4)}`
                          : " · Native"}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="badge">{asset.network}</span>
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
                    {asset.allocationPct ? `${asset.allocationPct}%` : "—"}
                  </td>
                  <td className="text-right mono text-muted" style={{ fontSize: "0.74rem" }}>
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
