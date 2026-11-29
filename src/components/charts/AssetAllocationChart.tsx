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

  return (
    <section className="panel" aria-label="Portfolio allocation distribution">
      <div className="section-heading">
        <h2 className="section-title">Allocation</h2>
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
        <div
          style={{
            height: 220,
            display: "grid",
            placeItems: "center",
            border: "1px dashed var(--border-subtle)",
            borderRadius: "var(--radius-sm)",
            padding: "1rem",
            textAlign: "center",
          }}
        >
          <p className="text-muted" style={{ margin: 0, fontSize: "0.85rem" }}>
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
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2}
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.id} fill={slice.colorVar} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-elevated)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "8px",
                    color: "var(--text-primary)",
                    fontSize: "0.82rem",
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
                <span className="mono text-muted">
                  {slice.percentage.toFixed(2)}% ·{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {formatUsd(slice.valueUsdStr, { hidden: hideBalances })}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
