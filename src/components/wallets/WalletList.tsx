"use client";

import { useState, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { formatQuantity, formatUtcTimestamp, shortenAddress } from "@/lib/utils/format";
import type { WalletCategoryId } from "@/types/portfolio-ui";
import {
  WALLET_CATEGORIES,
  type LiveWalletBalanceDto,
  type WalletRecord,
} from "@/types/wallet";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface WalletListProps {
  wallets: readonly WalletRecord[];
  liveBalancesByWalletId?: Record<string, LiveWalletBalanceDto>;
  onUpdated: (wallet: WalletRecord) => void;
  onDeleted: (walletId: string) => void;
}

const CATEGORY_LABELS: Record<WalletCategoryId, string> = {
  COLD_STORAGE: "Cold Storage",
  TRADING: "Trading",
  SAVINGS: "Savings",
  VAULT: "Vault",
  OTHER: "Other",
};

function getCategoryBadgeClass(category: WalletCategoryId): string {
  switch (category) {
    case "COLD_STORAGE":
      return "badge-cyan";
    case "TRADING":
      return "badge-accent";
    case "SAVINGS":
      return "badge-positive";
    case "VAULT":
      return "badge-info";
    default:
      return "";
  }
}

function getNetworkCoinClass(network: string): string {
  switch (network.toUpperCase()) {
    case "BTC":
      return styles.coinBTC ?? "";
    case "ETH":
      return styles.coinETH ?? "";
    case "SOL":
      return styles.coinSOL ?? "";
    case "BNB":
      return styles.coinBNB ?? "";
    default:
      return "";
  }
}

export function WalletList({
  wallets,
  liveBalancesByWalletId = {},
  onUpdated,
  onDeleted,
}: WalletListProps) {
  const { hideBalances } = usePreferences();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editCategory, setEditCategory] = useState<WalletCategoryId>("COLD_STORAGE");
  const [editNotes, setEditNotes] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const grouped = wallets.reduce<Record<string, WalletRecord[]>>((acc, wallet) => {
    const key = wallet.category;
    const bucket = acc[key] ?? [];
    bucket.push(wallet);
    acc[key] = bucket;
    return acc;
  }, {});

  async function handleCopy(wallet: WalletRecord) {
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopiedId(wallet.id);
      setTimeout(() => setCopiedId((prev) => (prev === wallet.id ? null : prev)), 1500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  function startEdit(wallet: WalletRecord) {
    setActionError(null);
    setConfirmDeleteId(null);
    setEditingId(wallet.id);
    setEditLabel(wallet.label);
    setEditCategory(wallet.category);
    setEditNotes(wallet.notes ?? "");
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>, walletId: string) {
    event.preventDefault();
    setActionError(null);
    setBusyId(walletId);

    try {
      const res = await fetch(`/api/wallets/${walletId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: editLabel,
          category: editCategory,
          notes: editNotes.trim() || null,
        }),
      });

      const data = (await res.json().catch(() => null)) as
        | { wallet?: WalletRecord; error?: string }
        | null;

      if (!res.ok || !data?.wallet) {
        setActionError(data?.error ?? "Could not update wallet.");
        return;
      }

      onUpdated(data.wallet);
      setEditingId(null);
    } catch {
      setActionError("Network error while updating wallet.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(wallet: WalletRecord) {
    setActionError(null);
    setConfirmDeleteId(null);
    setBusyId(wallet.id);

    try {
      const res = await fetch(`/api/wallets/${wallet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !wallet.archivedAt }),
      });

      const data = (await res.json().catch(() => null)) as
        | { wallet?: WalletRecord; error?: string }
        | null;

      if (!res.ok || !data?.wallet) {
        setActionError(data?.error ?? "Could not update archive status.");
        return;
      }

      onUpdated(data.wallet);
    } catch {
      setActionError("Network error while changing archive state.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(walletId: string) {
    setActionError(null);
    setBusyId(walletId);

    try {
      const res = await fetch(`/api/wallets/${walletId}`, {
        method: "DELETE",
      });

      const data = (await res.json().catch(() => null)) as { error?: string } | null;

      if (!res.ok) {
        setActionError(data?.error ?? "Could not delete wallet.");
        setConfirmDeleteId(null);
        return;
      }

      onDeleted(walletId);
      setConfirmDeleteId(null);
    } catch {
      setActionError("Network error while deleting wallet.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={styles.walletGroupList}>
      {actionError ? (
        <p className="auth-error" role="alert">
          {actionError}
        </p>
      ) : null}

      {Object.entries(grouped).map(([category, groupWallets]) => {
        const catId = category as WalletCategoryId;
        const catLabel = CATEGORY_LABELS[catId] ?? category;

        return (
          <section key={category} className="page-stack" aria-label={`Category ${catLabel}`}>
            <div className={`section-heading ${styles.walletGroupHeading}`}>
              <div className={styles.sectionTitleGroup}>
                <span className={styles.sectionSlash} aria-hidden="true" />
                <h2 className="section-title">{catLabel}</h2>
                <span className={`badge ${getCategoryBadgeClass(catId)}`}>{catLabel}</span>
              </div>
              <span className="badge mono">
                {groupWallets.length} {groupWallets.length === 1 ? "wallet" : "wallets"}
              </span>
            </div>

            <div className={styles.walletCardGrid}>
              {groupWallets.map((wallet) => {
                const isEditing = editingId === wallet.id;
                const isBusy = busyId === wallet.id;
                const isArchived = Boolean(wallet.archivedAt);

                return (
                  <article key={wallet.id} className={`panel ${styles.walletCard}`}>
                    {isEditing ? (
                      <form
                        onSubmit={(e) => void handleSaveEdit(e, wallet.id)}
                        className="auth-form"
                      >
                        <div className={styles.priceCardHeader}>
                          <strong>Edit Wallet</strong>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                            aria-label="Cancel edit"
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="field">
                          <label htmlFor={`edit-label-${wallet.id}`}>Label</label>
                          <input
                            id={`edit-label-${wallet.id}`}
                            type="text"
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            disabled={isBusy}
                            required
                            maxLength={64}
                          />
                        </div>

                        <div className="field">
                          <label htmlFor={`edit-category-${wallet.id}`}>Category</label>
                          <select
                            id={`edit-category-${wallet.id}`}
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as WalletCategoryId)}
                            disabled={isBusy}
                          >
                            {WALLET_CATEGORIES.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="field">
                          <label htmlFor={`edit-notes-${wallet.id}`}>Notes</label>
                          <input
                            id={`edit-notes-${wallet.id}`}
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            disabled={isBusy}
                            maxLength={280}
                          />
                        </div>

                        <div className={styles.inlineActions}>
                          <button type="submit" className="btn-primary" disabled={isBusy}>
                            {isBusy ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className={styles.priceCardHeader}>
                          <div className={styles.walletIdentity}>
                            <span
                              className={`${styles.coinBadge} ${getNetworkCoinClass(wallet.network)}`}
                              aria-hidden="true"
                            >
                              {wallet.network}
                            </span>
                            <strong className={styles.walletLabel}>{wallet.label}</strong>
                            <span className="badge mono">{wallet.network}</span>
                          </div>
                          <span className={`badge ${isArchived ? "badge-warning" : "badge-positive"}`}>
                            {isArchived ? "Archived" : "Active"}
                          </span>
                        </div>

                        <div className={styles.walletAddressRow}>
                          <span className={`mono ${styles.walletAddressText}`} title={wallet.address}>
                            {shortenAddress(wallet.address, 12, 8)}
                          </span>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => void handleCopy(wallet)}
                            aria-label={`Copy public address for ${wallet.label}`}
                            title={copiedId === wallet.id ? "Copied" : "Copy full public address"}
                          >
                            {copiedId === wallet.id ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <Copy size={14} aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {wallet.notes ? <p className={styles.walletNotes}>{wallet.notes}</p> : null}

                        {(() => {
                          const live = liveBalancesByWalletId[wallet.id];
                          if (!live) {
                            return null;
                          }
                          if (live.status === "error") {
                            return (
                              <div role="alert" className={styles.walletBalanceError}>
                                <div className={styles.walletBalanceHeader}>
                                  <strong className="text-negative">
                                    Provider Error ({live.provider})
                                  </strong>
                                  <span className={`mono ${styles.walletBalanceTimestamp}`}>
                                    {formatUtcTimestamp(live.fetchedAt)}
                                  </span>
                                </div>
                                <p className={styles.walletBalanceErrorMsg}>
                                  {live.error ?? "Balance unavailable (not treated as zero)."}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className={styles.walletBalanceBox}>
                              <div className={styles.walletBalanceHeader}>
                                <span className="badge badge-positive">
                                  {live.provider} · {live.fromCache ? "Cached" : "Live"}
                                </span>
                                <span className={`mono ${styles.walletBalanceTimestamp}`}>
                                  {formatUtcTimestamp(live.fetchedAt)}
                                </span>
                              </div>

                              {live.assets.map((asset) => (
                                <div key={asset.assetId} className={styles.walletAssetRow}>
                                  <span>
                                    <strong>{asset.symbol}</strong>{" "}
                                    <span className={styles.walletAssetName}>{asset.name}</span>
                                  </span>
                                  <span className={`mono ${styles.walletAssetAmount}`}>
                                    {formatQuantity(asset.balance, { hidden: hideBalances })}{" "}
                                    {asset.symbol}
                                  </span>
                                </div>
                              ))}

                              {live.metadata?.unconfirmedBalance ? (
                                <span className={`mono ${styles.walletMempoolNote}`}>
                                  Unconfirmed mempool delta: {live.metadata.unconfirmedBalance} BTC
                                </span>
                              ) : null}
                            </div>
                          );
                        })()}

                        <div className={styles.walletFooter}>
                          <span className={`mono ${styles.walletFooterMeta}`}>
                            {wallet.snapshotsCount} snapshot(s) · Added{" "}
                            {formatUtcTimestamp(wallet.createdAt)}
                          </span>

                          <div className={styles.walletActions}>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => startEdit(wallet)}
                              disabled={isBusy}
                              aria-label={`Edit ${wallet.label}`}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => void handleToggleArchive(wallet)}
                              disabled={isBusy}
                              title={
                                isArchived ? "Restore wallet" : "Archive wallet (preserves history)"
                              }
                              aria-label={
                                isArchived ? `Restore ${wallet.label}` : `Archive ${wallet.label}`
                              }
                            >
                              {isArchived ? (
                                <ArchiveRestore size={14} aria-hidden="true" />
                              ) : (
                                <Archive size={14} aria-hidden="true" />
                              )}
                            </button>

                            {confirmDeleteId === wallet.id ? (
                              <>
                                <button
                                  type="button"
                                  className={`btn-primary ${styles.btnCompact}`}
                                  onClick={() => void handleDelete(wallet.id)}
                                  disabled={isBusy}
                                >
                                  {isBusy ? "..." : "Confirm Delete"}
                                </button>
                                <button
                                  type="button"
                                  className={`btn-secondary ${styles.btnCompact}`}
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={isBusy}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => setConfirmDeleteId(wallet.id)}
                                disabled={isBusy}
                                title={
                                  wallet.snapshotsCount > 0
                                    ? "Wallet has historical snapshots — archive instead"
                                    : "Delete wallet permanently"
                                }
                                aria-label={`Delete ${wallet.label}`}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
