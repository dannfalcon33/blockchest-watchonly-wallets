"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Layers,
  Network,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatPercent, formatUsd } from "@/lib/utils/format";
import type { PortfolioHistoryPointDto } from "@/services/portfolio/portfolio.service";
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
  trendPoints?: readonly PortfolioHistoryPointDto[];
  trendWindowLabel?: string;
}

function buildTrendGeometry(points: readonly PortfolioHistoryPointDto[]) {
  const values = points.map((p) => p.totalValueUsd);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal;

  const width = 300;
  const height = 56;
  const padX = 4;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? padX + innerW / 2 : padX + (idx / (points.length - 1)) * innerW;
    const norm = span === 0 ? 0.5 : (pt.totalValueUsd - minVal) / span;
    const y = padY + (1 - norm) * innerH;
    return { x, y };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath =
    first && last
      ? `M ${first.x.toFixed(1)} ${(height - padY).toFixed(1)} ` +
        coords.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ") +
        ` L ${last.x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : "";

  return { polyline, areaPath, last };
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
  trendPoints = [],
  trendWindowLabel = "OBSERVED",
}: PortfolioSummaryProps) {
  const { hideBalances } = usePreferences();
  const hasDelta = observedDeltaPct !== null && observedDeltaUsd !== null;
  const isPositive = hasDelta ? Number(observedDeltaPct) >= 0 : true;
  const canRenderTrend = trendPoints.length >= 2 && !hideBalances;
  const trendGeometry = canRenderTrend ? buildTrendGeometry(trendPoints) : null;

  return (
    <section className={`panel ${styles.heroPanel}`} aria-label="Consolidated portfolio summary">
      <div className={styles.heroTop}>
        <div className={styles.heroMain}>
          <div className={styles.heroLabelRow}>
            <p className={styles.heroLabel}>Consolidated Net Worth (USD)</p>
          </div>
          <p className={`${styles.heroValue} mono`}>
            {formatUsd(totalValueUsd, { hidden: hideBalances })}
          </p>
          <div className={styles.heroDeltaRow}>
            {hasDelta ? (
              <>
                <span className={`badge ${isPositive ? "badge-positive" : "badge-negative"}`}>
                  {isPositive ? (
                    <ArrowUpRight size={13} aria-hidden="true" />
                  ) : (
                    <ArrowDownRight size={13} aria-hidden="true" />
                  )}
                  <span className="mono">{formatPercent(observedDeltaPct)}</span>
                </span>
                <span className="text-muted mono">
                  {hideBalances
                    ? "•••••• (24h observed)"
                    : `${isPositive ? "+" : ""}${formatUsd(observedDeltaUsd)} (24h observed valuation change)`}
                </span>
              </>
            ) : (
              <span className={styles.heroDeltaNote}>
                Observed 24h delta appears once at least 2 persisted snapshots exist within 24h.
              </span>
            )}
          </div>
        </div>

        <div className={styles.heroRightCol}>
          <div className={styles.heroBadges}>
            <span className="badge badge-accent">Watch-Only</span>
            {!isComplete ? <span className="badge badge-warning">Partial Valuation</span> : null}
            {isStale ? <span className="badge badge-warning">Stale Snapshot</span> : null}
          </div>

          {trendGeometry ? (
            <div
              className={styles.heroSparkBox}
              aria-label={`Observed portfolio trend across ${trendPoints.length} persisted snapshots`}
            >
              <div className={styles.heroSparkHeader}>
                <span>{trendWindowLabel}</span>
                <span>{trendPoints.length} SNAPSHOTS</span>
              </div>
              <svg
                className={styles.heroSparkSvg}
                viewBox="0 0 300 56"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="heroCyanArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--bc-cyan)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--bc-cyan)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={trendGeometry.areaPath} fill="url(#heroCyanArea)" />
                <polyline
                  fill="none"
                  stroke="var(--bc-cyan)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={trendGeometry.polyline}
                />
                {trendGeometry.last ? (
                  <circle
                    cx={trendGeometry.last.x}
                    cy={trendGeometry.last.y}
                    r="3.5"
                    fill="var(--bc-text-primary)"
                    stroke="var(--bc-cyan)"
                    strokeWidth="2"
                  />
                ) : null}
              </svg>
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiBox}>
          <span className={styles.kpiIconCyan} aria-hidden="true">
            <Wallet size={18} />
          </span>
          <div className={styles.kpiContent}>
            <span className={styles.kpiBoxLabel}>Active Wallets</span>
            <span className={`${styles.kpiBoxValue} mono`}>{activeWalletsCount}</span>
          </div>
        </div>

        <div className={styles.kpiBox}>
          <span className={styles.kpiIconCyan} aria-hidden="true">
            <Network size={18} />
          </span>
          <div className={styles.kpiContent}>
            <span className={styles.kpiBoxLabel}>Networks Covered</span>
            <span className={`${styles.kpiBoxValue} mono`}>{networksCovered} / 4</span>
          </div>
        </div>

        <div className={styles.kpiBox}>
          <span className={styles.kpiIconAccent} aria-hidden="true">
            <Layers size={18} />
          </span>
          <div className={styles.kpiContent}>
            <span className={styles.kpiBoxLabel}>Priced Assets</span>
            <span className={`${styles.kpiBoxValue} mono`}>{pricedAssetsCount}</span>
          </div>
        </div>

        <div className={styles.kpiBox}>
          <span
            className={unpricedAssetsCount > 0 ? styles.kpiIconWarning : styles.kpiIconCyan}
            aria-hidden="true"
          >
            {unpricedAssetsCount > 0 ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}
          </span>
          <div className={styles.kpiContent}>
            <span className={styles.kpiBoxLabel}>Unpriced Assets</span>
            <span className={`${styles.kpiBoxValue} mono`}>{unpricedAssetsCount}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
