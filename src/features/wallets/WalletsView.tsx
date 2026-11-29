"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { StatePanel } from "@/components/ui/StatePanel";
import { WalletForm } from "@/components/wallets/WalletForm";
import { WalletList } from "@/components/wallets/WalletList";
import { formatUtcTimestamp } from "@/lib/utils/format";
import type { NetworkSymbol } from "@/types/portfolio-ui";
import type { LiveWalletBalanceDto, WalletRecord } from "@/types/wallet";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface WalletsViewProps {
  initialWallets: WalletRecord[];
}

const NETWORK_FILTERS: readonly ("ALL" | NetworkSymbol)[] = ["ALL", "BTC", "ETH", "SOL", "BNB"];

export function WalletsView({ initialWallets }: WalletsViewProps) {
  const [wallets, setWallets] = useState<WalletRecord[]>(initialWallets);
  const [statusTab, setStatusTab] = useState<"active" | "archived">("active");
  const [networkFilter, setNetworkFilter] = useState<"ALL" | NetworkSymbol>("ALL");
  const [liveBalances, setLiveBalances] = useState<Record<string, LiveWalletBalanceDto>>({});
  const [syncingBalances, setSyncingBalances] = useState(false);
  const [syncSummary, setSyncSummary] = useState<{
    succeeded: number;
    failed: number;
    fetchedAt: string;
  } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeCount = useMemo(
    () => wallets.filter((w) => !w.archivedAt).length,
    [wallets],
  );
  const archivedCount = wallets.length - activeCount;

  const visibleWallets = useMemo(() => {
    return wallets.filter((wallet) => {
      const isArchived = Boolean(wallet.archivedAt);
      if (statusTab === "active" && isArchived) return false;
      if (statusTab === "archived" && !isArchived) return false;
      if (networkFilter !== "ALL" && wallet.network !== networkFilter) return false;
      return true;
    });
  }, [wallets, statusTab, networkFilter]);

  async function handleFetchBalances(forceRefresh = false) {
    setSyncingBalances(true);
    setSyncError(null);

    try {
      const url = forceRefresh ? "/api/wallets/balances?refresh=true" : "/api/wallets/balances";
      const res = await fetch(url, { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | {
            wallets?: LiveWalletBalanceDto[];
            summary?: { succeeded: number; failed: number; fetchedAt: string };
            error?: string;
          }
        | null;

      if (!res.ok || !data?.wallets) {
        setSyncError(data?.error ?? "Could not fetch on-chain balances.");
        return;
      }

      const nextMap: Record<string, LiveWalletBalanceDto> = {};
      for (const item of data.wallets) {
        nextMap[item.walletId] = item;
      }
      setLiveBalances(nextMap);
      if (data.summary) {
        setSyncSummary(data.summary);
      }
    } catch {
      setSyncError("Network error while querying blockchain adapters.");
    } finally {
      setSyncingBalances(false);
    }
  }

  function handleCreated(created: WalletRecord) {
    setWallets((prev) => [created, ...prev]);
    setStatusTab("active");
  }

  function handleUpdated(updated: WalletRecord) {
    setWallets((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
  }

  function handleDeleted(walletId: string) {
    setWallets((prev) => prev.filter((w) => w.id !== walletId));
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Wallet Manager</h1>
          <p className="page-subtitle">
            Register watch-only public addresses in Neon and query live on-chain balances per
            network.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <span className="badge badge-positive">
            {activeCount} active · {archivedCount} archived
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={syncingBalances || activeCount === 0}
            onClick={() => void handleFetchBalances(Boolean(syncSummary))}
          >
            <RefreshCw size={14} />
            <span>
              {syncingBalances
                ? "Querying Networks..."
                : syncSummary
                  ? "Refresh Balances"
                  : "Fetch On-Chain Balances"}
            </span>
          </button>
        </div>
      </div>

      {syncSummary ? (
        <div
          className="panel"
          role="status"
          style={{
            padding: "0.75rem 1rem",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.82rem",
          }}
        >
          <span>
            On-chain balance query completed: <strong>{syncSummary.succeeded}</strong> succeeded
            {syncSummary.failed > 0 ? (
              <>
                , <strong className="text-negative">{syncSummary.failed}</strong> failed
              </>
            ) : null}
            . USD valuation arrives in Phase 05 (Market Data).
          </span>
          <span className="mono text-muted">{formatUtcTimestamp(syncSummary.fetchedAt)}</span>
        </div>
      ) : null}

      {syncError ? (
        <p className="auth-error" role="alert">
          {syncError}
        </p>
      ) : null}

      <WalletForm onCreated={handleCreated} />

      <section className="panel" aria-label="Filter registered wallets">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <div className={styles.segmented} role="tablist" aria-label="Wallet archive status">
            <button
              type="button"
              role="tab"
              aria-selected={statusTab === "active"}
              onClick={() => setStatusTab("active")}
              className={`${styles.segmentBtn} ${statusTab === "active" ? styles.segmentBtnActive : ""}`}
            >
              Active ({activeCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusTab === "archived"}
              onClick={() => setStatusTab("archived")}
              className={`${styles.segmentBtn} ${statusTab === "archived" ? styles.segmentBtnActive : ""}`}
            >
              Archived ({archivedCount})
            </button>
          </div>

          <div className={styles.segmented} role="group" aria-label="Filter wallets by network">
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
        </div>
      </section>

      {visibleWallets.length === 0 ? (
        <StatePanel
          variant="empty"
          title={
            statusTab === "archived"
              ? "No archived wallets"
              : wallets.length === 0
                ? "No watch-only wallets registered yet"
                : "No wallets match the selected network filter"
          }
          description={
            statusTab === "archived"
              ? "Archived wallets preserve historical balance snapshots without appearing in active tracking."
              : wallets.length === 0
                ? "Add your first public Bitcoin, Ethereum, Solana, or BNB Chain address above, then click Fetch On-Chain Balances."
                : "Clear the network filter to see all registered wallets."
          }
          actionLabel={networkFilter !== "ALL" ? "Show All Networks" : undefined}
          onAction={networkFilter !== "ALL" ? () => setNetworkFilter("ALL") : undefined}
        />
      ) : (
        <WalletList
          wallets={visibleWallets}
          liveBalancesByWalletId={liveBalances}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
