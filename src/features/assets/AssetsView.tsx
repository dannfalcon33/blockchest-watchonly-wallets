"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { HoldingsTable } from "@/components/dashboard/HoldingsTable";
import { StatePanel } from "@/components/ui/StatePanel";
import type { PortfolioOverviewDto } from "@/services/portfolio/portfolio.service";
import type { NetworkSymbol } from "@/types/portfolio-ui";
import styles from "@/components/dashboard/DashboardComponents.module.css";

const NETWORK_FILTERS: readonly ("ALL" | NetworkSymbol)[] = ["ALL", "BTC", "ETH", "SOL", "BNB"];

interface AssetsViewProps {
  initialOverview: PortfolioOverviewDto;
}

export function AssetsView({ initialOverview }: AssetsViewProps) {
  const [overview, setOverview] = useState<PortfolioOverviewDto>(initialOverview);
  const [networkFilter, setNetworkFilter] = useState<"ALL" | NetworkSymbol>("ALL");
  const [query, setQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return overview.holdings.filter((asset) => {
      if (networkFilter !== "ALL" && asset.network !== networkFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        asset.symbol.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        (asset.contractAddress?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [overview.holdings, networkFilter, query]);

  const unpricedInView = useMemo(
    () => filtered.filter((asset) => asset.priceUsd === null || asset.valueUsd === null).length,
    [filtered],
  );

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
      setSyncError("Network error while syncing portfolio.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Asset <span className={styles.titleAccent}>Holdings</span>
          </h1>
          <p className="page-subtitle">
            Normalized persisted balances identified by network and contract address.
          </p>
        </div>

        <div className={styles.headerActions}>
          {unpricedInView > 0 ? (
            <span className="badge badge-warning mono">{unpricedInView} unpriced</span>
          ) : null}
          <button
            type="button"
            className="btn-secondary"
            disabled={syncing || overview.activeWalletsCount === 0}
            onClick={() => void handleSync()}
          >
            <RefreshCw
              size={14}
              className={syncing ? styles.spin : undefined}
              aria-hidden="true"
            />
            <span>{syncing ? "Syncing..." : "Sync Portfolio"}</span>
          </button>
        </div>
      </div>

      {syncError ? (
        <p className="auth-error" role="alert">
          {syncError}
        </p>
      ) : null}

      <section className="panel" aria-label="Filter holdings">
        <div className={`dashboard-grid grid-2 ${styles.filterGridEnd}`}>
          <div className="field">
            <label htmlFor="asset-search">Filter by symbol, name, or contract</label>
            <input
              id="asset-search"
              type="search"
              placeholder="Search BTC, USDC, 0x..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className={styles.filterControlGroup}>
            <div className={styles.segmented} role="group" aria-label="Filter by blockchain network">
              {NETWORK_FILTERS.map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetworkFilter(net)}
                  aria-pressed={networkFilter === net}
                  className={`${styles.segmentBtn} ${networkFilter === net ? styles.segmentBtnActive : ""}`}
                >
                  {net}
                </button>
              ))}
            </div>

            <span className="badge badge-cyan mono">
              {filtered.length} / {overview.holdings.length} shown
            </span>
          </div>
        </div>
      </section>

      {!overview.hasSyncedData ? (
        <StatePanel
          variant="empty"
          title="No persisted holdings yet"
          description="Register wallets in Wallet Manager and run Sync Portfolio to populate your real asset ledger."
          actionLabel={overview.activeWalletsCount > 0 ? "Sync Portfolio Now" : undefined}
          onAction={overview.activeWalletsCount > 0 ? () => void handleSync() : undefined}
        />
      ) : filtered.length === 0 ? (
        <StatePanel
          variant="empty"
          title="No matching assets found"
          description="Adjust your search query or network filter."
          actionLabel="Reset Filters"
          onAction={() => {
            setNetworkFilter("ALL");
            setQuery("");
          }}
        />
      ) : (
        <HoldingsTable holdings={filtered} title="Consolidated Holdings Ledger" />
      )}
    </div>
  );
}
