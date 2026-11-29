"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AssetAllocationChart } from "@/components/charts/AssetAllocationChart";
import { PortfolioPerformanceChart } from "@/components/charts/PortfolioPerformanceChart";
import { AssetPriceCard, type MarketCardQuote } from "@/components/dashboard/AssetPriceCard";
import { HoldingsTable } from "@/components/dashboard/HoldingsTable";
import { PortfolioSummary } from "@/components/dashboard/PortfolioSummary";
import { SyncStatus } from "@/components/dashboard/SyncStatus";
import { StatePanel } from "@/components/ui/StatePanel";
import type { PortfolioOverviewDto } from "@/services/portfolio/portfolio.service";

interface MarketOverviewApiResponse {
  quotes: MarketCardQuote[];
  provider: string;
  hasStaleData: boolean;
  error?: string;
  checkedAt: string;
}

interface DashboardViewProps {
  initialOverview: PortfolioOverviewDto;
}

export function DashboardView({ initialOverview }: DashboardViewProps) {
  const [overview, setOverview] = useState<PortfolioOverviewDto>(initialOverview);
  const [syncingPortfolio, setSyncingPortfolio] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [marketData, setMarketData] = useState<MarketOverviewApiResponse | null>(null);
  const [loadingMarket, setLoadingMarket] = useState(true);
  const [marketError, setMarketError] = useState<string | null>(null);

  const loadMarketOverview = useCallback(async (forceRefresh: boolean) => {
    setLoadingMarket(true);
    setMarketError(null);
    try {
      const url = forceRefresh ? "/api/market/overview?refresh=true" : "/api/market/overview";
      const res = await fetch(url, { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | (MarketOverviewApiResponse & { error?: string })
        | null;

      if (!res.ok || !data?.quotes) {
        setMarketError(data?.error ?? "Unable to load live market quotes.");
        return;
      }
      setMarketData(data);
    } catch {
      setMarketError("Network error while fetching live market overview.");
    } finally {
      setLoadingMarket(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/market/overview", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | (MarketOverviewApiResponse & { error?: string })
          | null;
        if (cancelled) return;
        if (!res.ok || !data?.quotes) {
          setMarketError(data?.error ?? "Unable to load live market quotes.");
        } else {
          setMarketData(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMarketError("Network error while fetching live market overview.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMarket(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRunPortfolioSync() {
    setSyncingPortfolio(true);
    setSyncError(null);
    setSyncMessage(null);

    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | {
            overview?: PortfolioOverviewDto;
            sync?: { skipped?: boolean; reason?: string; status?: string; durationMs?: number };
            error?: string;
          }
        | null;

      if (!res.ok) {
        setSyncError(data?.error ?? "Portfolio sync failed.");
        return;
      }

      if (data?.overview) {
        setOverview(data.overview);
      }

      if (data?.sync?.skipped && data.sync.reason === "no_active_wallets") {
        setSyncMessage("Add at least one active watch-only wallet in Wallets before syncing.");
      } else if (data?.sync) {
        setSyncMessage(
          `Snapshot persisted in Neon (${data.sync.status ?? "OK"} · ${data.sync.durationMs ?? 0}ms).`,
        );
      }
    } catch {
      setSyncError("Network error while executing portfolio sync.");
    } finally {
      setSyncingPortfolio(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Portfolio Overview</h1>
          <p className="page-subtitle">
            Consolidated watch-only net worth and persisted historical snapshots on Neon PostgreSQL.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <button
            type="button"
            className="btn-primary"
            disabled={syncingPortfolio || overview.activeWalletsCount === 0}
            onClick={() => void handleRunPortfolioSync()}
          >
            <RefreshCw size={14} />
            <span>{syncingPortfolio ? "Syncing Chains & Prices..." : "Sync Portfolio Now"}</span>
          </button>
        </div>
      </div>

      {syncError ? (
        <p className="auth-error" role="alert">
          {syncError}
        </p>
      ) : null}

      {syncMessage ? (
        <p
          role="status"
          style={{
            margin: 0,
            padding: "0.6rem 0.85rem",
            borderRadius: "var(--radius-sm)",
            border: "1px solid rgba(0, 214, 143, 0.38)",
            background: "var(--color-positive-muted)",
            color: "var(--color-positive)",
            fontSize: "0.84rem",
          }}
        >
          {syncMessage}
        </p>
      ) : null}

      <SyncStatus
        lastSyncedAt={overview.coverage.lastSnapshotAt}
        status={overview.latestSyncRun?.status ?? null}
        isStale={overview.isStale}
        errorSummary={overview.latestSyncRun?.errorSummary ?? null}
      />

      {overview.activeWalletsCount === 0 ? (
        <section className="panel" role="status">
          <div className="section-heading" style={{ marginBottom: "0.5rem" }}>
            <h2 className="section-title">No watch-only wallets registered yet</h2>
            <span className="badge badge-accent">Ready to Track</span>
          </div>
          <p className="text-muted" style={{ margin: "0 0 1rem", maxWidth: "60ch", fontSize: "0.9rem" }}>
            Register your public Bitcoin, Ethereum, Solana, or BNB Chain addresses in Wallet Manager,
            then run Sync Portfolio Now to capture your first persisted snapshot.
          </p>
          <Link href="/wallets" className="btn-primary">
            Open Wallet Manager
          </Link>
        </section>
      ) : !overview.hasSyncedData || !overview.summary ? (
        <StatePanel
          variant="empty"
          title={`${overview.activeWalletsCount} wallet(s) registered — awaiting first snapshot`}
          description="Page loads never hit external blockchains automatically. Click Sync Portfolio Now to fetch balances, value your holdings with CoinGecko, and record your first historical checkpoint."
          actionLabel={syncingPortfolio ? "Syncing..." : "Sync Portfolio Now"}
          onAction={() => void handleRunPortfolioSync()}
        />
      ) : (
        <>
          <PortfolioSummary
            totalValueUsd={overview.summary.totalValueUsd}
            observedDeltaUsd={overview.summary.observedDeltaUsd}
            observedDeltaPct={overview.summary.observedDeltaPct}
            activeWalletsCount={overview.activeWalletsCount}
            pricedAssetsCount={overview.summary.pricedAssetsCount}
            unpricedAssetsCount={overview.summary.unpricedAssetsCount}
            networksCovered={overview.networksCovered}
            isComplete={overview.summary.isComplete}
            isStale={overview.isStale}
          />

          <div className="dashboard-grid grid-2-1">
            <PortfolioPerformanceChart seriesByTimeframe={overview.historyByTimeframe} />
            <AssetAllocationChart
              byNetwork={overview.allocation.byNetwork}
              byAsset={overview.allocation.byAsset}
              byWallet={overview.allocation.byWallet}
            />
          </div>

          <HoldingsTable holdings={overview.holdings} title="Persisted Holdings & Valuation" />
        </>
      )}

      <section aria-label="Live major market quotes">
        <div className="section-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <h2 className="section-title">Market Overview</h2>
            <span className="badge badge-positive">
              Live · {marketData?.provider ?? "CoinGecko"}
            </span>
            {marketData?.hasStaleData ? (
              <span className="badge badge-warning">Stale Fallback Active</span>
            ) : null}
          </div>

          <button
            type="button"
            className="btn-secondary"
            disabled={loadingMarket}
            onClick={() => void loadMarketOverview(true)}
          >
            <RefreshCw size={14} />
            <span>{loadingMarket ? "Updating..." : "Refresh Quotes"}</span>
          </button>
        </div>

        {marketError ? (
          <p className="auth-error" role="alert" style={{ marginBottom: "0.75rem" }}>
            {marketError}
          </p>
        ) : null}

        {loadingMarket && !marketData ? (
          <div className="dashboard-grid grid-4" aria-busy="true">
            <div className="skeleton" style={{ height: 155 }} />
            <div className="skeleton" style={{ height: 155 }} />
            <div className="skeleton" style={{ height: 155 }} />
            <div className="skeleton" style={{ height: 155 }} />
          </div>
        ) : (
          <div className="dashboard-grid grid-4">
            {(marketData?.quotes ?? []).map((quote) => (
              <AssetPriceCard key={quote.assetId} ticker={quote} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
