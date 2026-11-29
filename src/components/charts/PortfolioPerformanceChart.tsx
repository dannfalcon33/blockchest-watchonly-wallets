"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatUsd } from "@/lib/utils/format";
import type { PortfolioHistoryPointDto } from "@/services/portfolio/portfolio.service";
import type { AnalyticsTimeframe } from "@/types/portfolio-ui";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface PortfolioPerformanceChartProps {
  seriesByTimeframe: Record<AnalyticsTimeframe, readonly PortfolioHistoryPointDto[]>;
  defaultTimeframe?: AnalyticsTimeframe;
  showDisclaimer?: boolean;
}

const TIMEFRAMES: readonly AnalyticsTimeframe[] = ["24H", "7D", "30D", "90D", "1Y", "ALL"];

export function PortfolioPerformanceChart({
  seriesByTimeframe,
  defaultTimeframe = "30D",
  showDisclaimer = true,
}: PortfolioPerformanceChartProps) {
  const { hideBalances } = usePreferences();
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>(defaultTimeframe);

  const data = [...seriesByTimeframe[timeframe]];

  return (
    <section
      className={`panel ${styles.chartPanel}`}
      aria-label="Portfolio historical valuation"
    >
      <div className="section-heading">
        <div>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionSlash} aria-hidden="true" />
            <h2 className="section-title">Portfolio Valuation History</h2>
          </div>
          <p className={`mono ${styles.sectionSubtitle}`}>
            Persisted Neon snapshots · {data.length} observed point{data.length === 1 ? "" : "s"} in{" "}
            {timeframe}
          </p>
        </div>

        <div className={styles.segmented} role="group" aria-label="Select chart timeframe">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              aria-pressed={timeframe === tf}
              className={`${styles.segmentBtn} ${timeframe === tf ? styles.segmentBtnActive : ""}`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {data.length === 0 ? (
        <div className={styles.chartEmptyState}>
          <p className={styles.chartEmptyText}>
            No persisted snapshots in {timeframe} yet. BlockChest strictly plots real recorded
            observations and never invents or interpolates past points.
          </p>
        </div>
      ) : (
        <div className={styles.chartContainer}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 2, bottom: 2 }}>
              <defs>
                <linearGradient id="blockchestAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--bc-accent-bright)" stopOpacity={0.34} />
                  <stop offset="70%" stopColor="var(--bc-accent)" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="var(--bc-accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="rgba(53, 66, 85, 0.45)"
                strokeDasharray="3 4"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                stroke="var(--bc-text-muted)"
                fontSize={11}
                fontFamily="var(--bc-font-family-mono)"
                tickLine={false}
                axisLine={{ stroke: "var(--bc-border)" }}
                dy={6}
              />
              <YAxis
                stroke="var(--bc-text-muted)"
                fontSize={11}
                fontFamily="var(--bc-font-family-mono)"
                tickLine={false}
                axisLine={false}
                width={74}
                tickFormatter={(val: number) =>
                  hideBalances
                    ? "•••"
                    : val >= 1000
                      ? `$${(val / 1000).toFixed(1)}k`
                      : `$${val.toFixed(0)}`
                }
              />
              <Tooltip
                cursor={{ stroke: "var(--bc-border-cyan)", strokeDasharray: "3 3" }}
                contentStyle={{
                  backgroundColor: "var(--bc-bg-elevated)",
                  border: "1px solid var(--bc-border-accent)",
                  borderRadius: "8px",
                  boxShadow: "var(--bc-shadow-elevated)",
                  color: "var(--bc-text-primary)",
                  fontFamily: "var(--bc-font-family-mono)",
                  fontSize: "0.78rem",
                }}
                labelStyle={{
                  color: "var(--bc-cyan)",
                  marginBottom: "0.25rem",
                  fontWeight: 600,
                }}
                formatter={(value) => [
                  formatUsd(typeof value === "number" ? value : Number(value), {
                    hidden: hideBalances,
                  }),
                  "Observed Total USD",
                ]}
              />
              <Area
                type="monotone"
                dataKey="totalValueUsd"
                stroke="var(--bc-accent-bright)"
                strokeWidth={2.25}
                fill="url(#blockchestAreaFill)"
                dot={
                  data.length <= 16
                    ? {
                        r: 3,
                        fill: "var(--bc-text-primary)",
                        stroke: "var(--bc-accent-bright)",
                        strokeWidth: 1.75,
                      }
                    : false
                }
                activeDot={{
                  r: 5,
                  fill: "var(--bc-text-primary)",
                  stroke: "var(--bc-accent-bright)",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {showDisclaimer ? (
        <p className={styles.chartNotice}>
          <Info size={14} aria-hidden="true" />
          <span>
            Financial notice: observed valuation changes include deposits, withdrawals, and
            transfers and do not represent flow-adjusted investment return (TWR).
          </span>
        </p>
      ) : null}
    </section>
  );
}
