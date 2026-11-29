"use client";

import { useState } from "react";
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
    <section className="panel" aria-label="Portfolio historical valuation">
      <div className="section-heading">
        <div>
          <h2 className="section-title">Portfolio Valuation History</h2>
          <p className="text-muted" style={{ margin: "0.2rem 0 0", fontSize: "0.8rem" }}>
            Persisted Neon snapshots ({data.length} observed point{data.length === 1 ? "" : "s"} in{" "}
            {timeframe})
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
        <div
          style={{
            height: 240,
            display: "grid",
            placeItems: "center",
            border: "1px dashed var(--border-subtle)",
            borderRadius: "var(--radius-sm)",
            padding: "1.25rem",
            textAlign: "center",
          }}
        >
          <p className="text-muted" style={{ margin: 0, maxWidth: "46ch", fontSize: "0.86rem" }}>
            No persisted snapshots in {timeframe} yet. BlockChest strictly plots real recorded
            observations and never invents or interpolates past points.
          </p>
        </div>
      ) : (
        <div className={styles.chartContainer}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="blockchestAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-secondary)" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="var(--accent-secondary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--text-muted)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--text-muted)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(val: number) =>
                  hideBalances
                    ? "•••"
                    : val >= 1000
                      ? `$${(val / 1000).toFixed(1)}k`
                      : `$${val.toFixed(0)}`
                }
              />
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
                  "Observed Total USD",
                ]}
              />
              <Area
                type="monotone"
                dataKey="totalValueUsd"
                stroke="var(--accent-secondary)"
                strokeWidth={2}
                fill="url(#blockchestAreaFill)"
                dot={data.length <= 12}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {showDisclaimer ? (
        <p className="text-muted" style={{ margin: "0.85rem 0 0", fontSize: "0.78rem" }}>
          Financial notice: observed valuation changes include deposits, withdrawals, and transfers
          and do not represent flow-adjusted investment return (TWR).
        </p>
      ) : null}
    </section>
  );
}
