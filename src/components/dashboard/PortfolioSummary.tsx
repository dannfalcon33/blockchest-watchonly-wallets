"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatPercent, formatUsd } from "@/lib/utils/format";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface PortfolioSummaryProps {
  totalValueUsd: string;
  observedDeltaUsd: string | null;
  observedDeltaPct: string | null;
  activeWalletsCount: number;
  pricedAssetsCount: number;
  unpricedAssetsCount: number;
  networksCovered: number;
  isComplete?: boolean;
  isStale?: boolean;
}

export function PortfolioSummary({
  totalValueUsd,
  observedDeltaUsd,
  observedDeltaPct,
  activeWalletsCount,
  pricedAssetsCount,
  unpricedAssetsCount,
  networksCovered,
  isComplete = true,
  isStale = false,
}: PortfolioSummaryProps) {
  const { hideBalances } = usePreferences();
  const hasDelta = observedDeltaPct !== null && observedDeltaUsd !== null;
  const isPositive = hasDelta ? Number(observedDeltaPct) >= 0 : true;

  return (
    <section className={`panel ${styles.heroPanel}`} aria-label="Consolidated portfolio summary">
      <div className={styles.heroTop}>
        <div>
          <p className={styles.heroLabel}>Consolidated Net Worth (USD)</p>
          <p className={`${styles.heroValue} mono`}>
            {formatUsd(totalValueUsd, { hidden: hideBalances })}
          </p>
          <div className={styles.heroDeltaRow}>
            {hasDelta ? (
              <>
                <span className={`badge ${isPositive ? "badge-positive" : "badge-negative"}`}>
                  {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                  <span className="mono">{formatPercent(observedDeltaPct)}</span>
                </span>
                <span className="text-muted mono">
                  {hideBalances
                    ? "•••••• (24h observed)"
                    : `${isPositive ? "+" : ""}${formatUsd(observedDeltaUsd)} (24h observed valuation change)`}
                </span>
              </>
            ) : (
              <span className="text-muted" style={{ fontSize: "0.82rem" }}>
                Observed 24h delta will appear once at least 2 persisted snapshots exist within 24h.
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
          <span className="badge badge-accent">Watch-Only</span>
          {!isComplete ? <span className="badge badge-warning">Partial Valuation</span> : null}
          {isStale ? <span className="badge badge-warning">Stale Snapshot</span> : null}
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiBox}>
          <span className={styles.kpiBoxLabel}>Active Wallets</span>
          <span className={`${styles.kpiBoxValue} mono`}>{activeWalletsCount}</span>
        </div>
        <div className={styles.kpiBox}>
          <span className={styles.kpiBoxLabel}>Networks Covered</span>
          <span className={`${styles.kpiBoxValue} mono`}>{networksCovered} / 4</span>
        </div>
        <div className={styles.kpiBox}>
          <span className={styles.kpiBoxLabel}>Priced Assets</span>
          <span className={`${styles.kpiBoxValue} mono`}>{pricedAssetsCount}</span>
        </div>
        <div className={styles.kpiBox}>
          <span className={styles.kpiBoxLabel}>Unpriced Assets</span>
          <span className={`${styles.kpiBoxValue} mono`}>{unpricedAssetsCount}</span>
        </div>
      </div>
    </section>
  );
}
