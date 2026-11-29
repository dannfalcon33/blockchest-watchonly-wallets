"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { AssetAllocationChart } from "@/components/charts/AssetAllocationChart";
import { PortfolioPerformanceChart } from "@/components/charts/PortfolioPerformanceChart";
import { StatePanel } from "@/components/ui/StatePanel";
import { formatUtcTimestamp } from "@/lib/utils/format";
import type { PortfolioOverviewDto } from "@/services/portfolio/portfolio.service";

interface AnalyticsViewProps {
  initialOverview: PortfolioOverviewDto;
}

export function AnalyticsView({ initialOverview }: AnalyticsViewProps) {
  const [overview, setOverview] = useState<PortfolioOverviewDto>(initialOverview);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  async function handleSync() {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { overview?: PortfolioOverviewDto; error?: string }
        | null;
      if (!res.ok) {
        setSyncError(data?.error ?? "Portfolio sync failed.");
        return;
      }
      if (data?.overview) {
        setOverview(data.overview);
      }
    } catch {
      setSyncError("Network error while running sync.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Portfolio Analytics</h1>
          <p className="page-subtitle">
            Historical snapshot evolution, distribution mix, real temporal coverage, and sync logs.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          disabled={syncing || overview.activeWalletsCount === 0}
          onClick={() => void handleSync()}
        >
          <RefreshCw size={14} />
          <span>{syncing ? "Capturing Snapshot..." : "Capture Snapshot Now"}</span>
        </button>
      </div>

      {syncError ? (
        <p className="auth-error" role="alert">
          {syncError}
        </p>
      ) : null}

      <section className="panel" aria-label="Historical coverage metadata">
        <div className="section-heading" style={{ marginBottom: "0.5rem" }}>
          <h2 className="section-title">Snapshot Coverage</h2>
          <span
            className={`badge ${
              !overview.hasSyncedData
                ? "badge-accent"
                : overview.isStale
                  ? "badge-warning"
                  : "badge-positive"
            }`}
          >
            {!overview.hasSyncedData
              ? "Awaiting First Snapshot"
              : overview.isStale
                ? "Stale / Partial"
                : "Persisted Snapshots Only"}
          </span>
        </div>

        {overview.coverage.firstSnapshotAt && overview.coverage.lastSnapshotAt ? (
          <p className="text-muted" style={{ margin: 0, fontSize: "0.86rem" }}>
            Observed window:{" "}
            <span className="mono">{formatUtcTimestamp(overview.coverage.firstSnapshotAt)}</span> →{" "}
            <span className="mono">{formatUtcTimestamp(overview.coverage.lastSnapshotAt)}</span> ·{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {overview.coverage.totalSnapshots}
            </strong>{" "}
            persisted checkpoint(s).
          </p>
        ) : (
          <p className="text-muted" style={{ margin: 0, fontSize: "0.86rem" }}>
            No snapshots persisted yet. The first sync establishes the initial baseline; BlockChest
            never invents historical values prior to the first observed checkpoint.
          </p>
        )}
      </section>

      {!overview.hasSyncedData ? (
        <StatePanel
          variant="empty"
          title="Historical series starts on first sync"
          description="Register at least one watch-only wallet and trigger a sync to record your first real valuation snapshot in Neon."
          actionLabel={overview.activeWalletsCount > 0 ? "Capture First Snapshot" : undefined}
          onAction={overview.activeWalletsCount > 0 ? () => void handleSync() : undefined}
        />
      ) : (
        <div className="dashboard-grid grid-2-1">
          <PortfolioPerformanceChart
            seriesByTimeframe={overview.historyByTimeframe}
            defaultTimeframe="30D"
            showDisclaimer
          />
          <AssetAllocationChart
            byNetwork={overview.allocation.byNetwork}
            byAsset={overview.allocation.byAsset}
            byWallet={overview.allocation.byWallet}
          />
        </div>
      )}

      <section className="panel" aria-label="Recent sync runs">
        <div className="section-heading">
          <h2 className="section-title">Recent Sync Runs</h2>
          <span className="badge">{overview.recentSyncRuns.length} run(s)</span>
        </div>

        {overview.recentSyncRuns.length === 0 ? (
          <p className="text-muted" style={{ margin: 0, fontSize: "0.85rem" }}>
            No sync runs recorded yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Started (UTC)</th>
                  <th>Status</th>
                  <th>Trigger</th>
                  <th className="text-right">Wallets</th>
                  <th className="text-right">Networks OK / Err</th>
                  <th className="text-right">Duration</th>
                  <th>Diagnostics</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentSyncRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="mono">{formatUtcTimestamp(run.startedAt)}</td>
                    <td>
                      <span
                        className={`badge ${
                          run.status === "SUCCESS"
                            ? "badge-positive"
                            : run.status === "PARTIAL"
                              ? "badge-warning"
                              : run.status === "FAILED"
                                ? "badge-negative"
                                : "badge-accent"
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td>{run.trigger}</td>
                    <td className="text-right mono">{run.walletsProcessed}</td>
                    <td className="text-right mono">
                      {run.networksSucceeded} / {run.networksFailed}
                    </td>
                    <td className="text-right mono">
                      {run.durationMs !== null ? `${run.durationMs}ms` : "—"}
                    </td>
                    <td className="text-muted" style={{ fontSize: "0.78rem" }}>
                      {run.errorSummary ?? "Clean run"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
