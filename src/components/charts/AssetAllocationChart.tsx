"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatUsd } from "@/lib/utils/format";
import type { AllocationSliceDto } from "@/services/portfolio/valuation";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface AssetAllocationChartProps {
  byNetwork: readonly AllocationSliceDto[];
  byAsset: readonly AllocationSliceDto[];
  byWallet?: readonly AllocationSliceDto[];
}

export function AssetAllocationChart({
  byNetwork,
  byAsset,
  byWallet = [],
}: AssetAllocationChartProps) {
  const { hideBalances } = usePreferences();
  const [mode, setMode] = useState<"network" | "asset" | "wallet">("network");

  const slices = [
    ...(mode === "network" ? byNetwork : mode === "asset" ? byAsset : byWallet),
  ];

  const totalPricedUsd = slices.reduce((acc, slice) => acc + slice.valueUsd, 0);

  return (
    <section
      className={`panel ${styles.chartPanel}`}
      aria-label="Portfolio allocation distribution"
    >
      <div className="section-heading">
        <div className={styles.sectionTitleGroup}>
          <span className={styles.sectionSlash} aria-hidden="true" />
          <h2 className="section-title">Asset Allocation</h2>
        </div>

        <div className={styles.segmented} role="group" aria-label="Allocation breakdown mode">
          <button
            type="button"
            onClick={() => setMode("network")}
            aria-pressed={mode === "network"}
            className={`${styles.segmentBtn} ${mode === "network" ? styles.segmentBtnActive : ""}`}
          >
            Network
          </button>
          <button
            type="button"
            onClick={() => setMode("asset")}
            aria-pressed={mode === "asset"}
            className={`${styles.segmentBtn} ${mode === "asset" ? styles.segmentBtnActive : ""}`}
          >
            Asset
          </button>
          {byWallet.length > 0 ? (
            <button
              type="button"
              onClick={() => setMode("wallet")}
              aria-pressed={mode === "wallet"}
              className={`${styles.segmentBtn} ${mode === "wallet" ? styles.segmentBtnActive : ""}`}
            >
              Wallet
            </button>
          ) : null}
        </div>
      </div>

      {slices.length === 0 ? (
        <div className={styles.chartEmptyState}>
          <p className={styles.chartEmptyText}>
            No priced holdings in the latest snapshot yet.
          </p>
        </div>
      ) : (
        <div className={styles.allocationWrap}>
          <div className={styles.allocationChart}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="valueUsd"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={2.5}
                  stroke="var(--bc-surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.id} fill={slice.colorVar} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bc-bg-elevated)",
                    border: "1px solid var(--bc-border-strong)",
                    borderRadius: "8px",
                    boxShadow: "var(--bc-shadow-elevated)",
                    color: "var(--bc-text-primary)",
                    fontFamily: "var(--bc-font-family-mono)",
                    fontSize: "0.78rem",
                  }}
                  formatter={(value) => [
                    formatUsd(typeof value === "number" ? value : Number(value), {
                      hidden: hideBalances,
                    }),
                    "Value",
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className={styles.legendList}>
            {slices.map((slice) => (
              <li key={slice.id} className={styles.legendRow}>
                <span className={styles.legendLeft}>
                  <span
                    className={styles.legendDot}
                    style={{ backgroundColor: slice.colorVar }}
                    aria-hidden="true"
                  />
                  <span>{slice.label}</span>
                </span>
                <span className={`mono ${styles.legendRight}`}>
                  <span className={styles.legendPct}>{slice.percentage.toFixed(2)}%</span>
                  <strong className={styles.legendVal}>
                    {formatUsd(slice.valueUsdStr, { hidden: hideBalances })}
                  </strong>
                </span>
              </li>
            ))}
          </ul>

          <div className={styles.allocationFooter}>
            <span className={styles.allocationFooterLabel}>Total Priced Value</span>
            <span className={`mono ${styles.allocationFooterValue}`}>
              {formatUsd(totalPricedUsd, { hidden: hideBalances })}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
