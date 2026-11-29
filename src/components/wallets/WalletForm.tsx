"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { validateWalletAddress } from "@/lib/validators/wallet-address";
import type { NetworkSymbol, WalletCategoryId } from "@/types/portfolio-ui";
import { WALLET_CATEGORIES, WALLET_NETWORKS, type WalletRecord } from "@/types/wallet";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface WalletFormProps {
  onCreated: (wallet: WalletRecord) => void;
}

export function WalletForm({ onCreated }: WalletFormProps) {
  const [label, setLabel] = useState("");
  const [network, setNetwork] = useState<NetworkSymbol>("BTC");
  const [category, setCategory] = useState<WalletCategoryId>("COLD_STORAGE");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedNetworkMeta = useMemo(
    () => WALLET_NETWORKS.find((item) => item.code === network) ?? WALLET_NETWORKS[0]!,
    [network],
  );

  const liveValidation = useMemo(() => {
    if (!address.trim()) {
      return null;
    }
    return validateWalletAddress(network, address);
  }, [network, address]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const check = validateWalletAddress(network, address);
    if (!check.valid) {
      setServerError(check.error ?? "Invalid public wallet address.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          network,
          category,
          address,
          notes: notes.trim() || undefined,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | { wallet?: WalletRecord; error?: string }
        | null;

      if (!response.ok || !data?.wallet) {
        setServerError(data?.error ?? "Could not save wallet.");
        setSubmitting(false);
        return;
      }

      onCreated(data.wallet);
      setLabel("");
      setAddress("");
      setNotes("");
      setSuccessMessage(`Saved "${data.wallet.label}" (${data.wallet.network}) to Neon.`);
    } catch {
      setServerError("Network error while saving wallet. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel" aria-label="Register watch-only public wallet">
      <div className="section-heading">
        <div>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionSlash} aria-hidden="true" />
            <h2 className="section-title">Register Watch-Only Wallet</h2>
          </div>
          <p className={styles.sectionSubtitle}>
            Public addresses only. BlockChest never accepts private keys, seed phrases, or signing
            permissions.
          </p>
        </div>
        <span className="badge badge-positive">
          <ShieldCheck size={12} aria-hidden="true" />
          Neon Persisted
        </span>
      </div>

      <form onSubmit={handleSubmit} className="dashboard-grid grid-2" noValidate>
        <div className="field">
          <label htmlFor="wallet-label">Wallet Label</label>
          <input
            id="wallet-label"
            type="text"
            placeholder="e.g. Hardware Vault BTC"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            disabled={submitting}
            maxLength={64}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="wallet-network">Blockchain Network</label>
          <select
            id="wallet-network"
            value={network}
            onChange={(e) => {
              setNetwork(e.target.value as NetworkSymbol);
              setServerError(null);
            }}
            disabled={submitting}
          >
            {WALLET_NETWORKS.map((net) => (
              <option key={net.code} value={net.code}>
                {net.name} ({net.code})
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="wallet-category">Category</label>
          <select
            id="wallet-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as WalletCategoryId)}
            disabled={submitting}
          >
            {WALLET_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="wallet-notes">Notes (optional)</label>
          <input
            id="wallet-notes"
            type="text"
            placeholder="e.g. Ledger Flex · Long-term reserve"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={submitting}
            maxLength={280}
          />
        </div>

        <div className={`field ${styles.formSpanFull}`}>
          <label htmlFor="wallet-address">Public Address (Watch-Only)</label>
          <input
            id="wallet-address"
            type="text"
            className="mono"
            placeholder={selectedNetworkMeta.placeholder}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setServerError(null);
              setSuccessMessage(null);
            }}
            disabled={submitting}
            autoComplete="off"
            spellCheck={false}
            required
          />
          <span className={styles.formHint}>{selectedNetworkMeta.formatHint}</span>

          {liveValidation ? (
            <div className={styles.formValidationRow}>
              {liveValidation.valid ? (
                <span className="badge badge-positive">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  Valid {liveValidation.format}
                </span>
              ) : (
                <span className="badge badge-negative" role="alert">
                  <ShieldAlert size={12} aria-hidden="true" />
                  {liveValidation.error}
                </span>
              )}
            </div>
          ) : null}
        </div>

        {serverError ? (
          <p className={`auth-error ${styles.formSpanFull}`} role="alert">
            {serverError}
          </p>
        ) : null}

        {successMessage ? (
          <p role="status" className={`${styles.syncNotice} ${styles.formSpanFull}`}>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{successMessage}</span>
          </p>
        ) : null}

        <div className={styles.formActions}>
          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || !label.trim() || !liveValidation?.valid}
          >
            <Plus size={15} aria-hidden="true" />
            <span>{submitting ? "Saving to Neon..." : "Add Watch-Only Wallet"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
