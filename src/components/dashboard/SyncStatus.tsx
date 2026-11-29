"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { formatUtcTimestamp } from "@/lib/utils/format";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface SyncStatusProps {
  lastSyncedAt: string | null;
  status: string | null;
  isStale?: boolean;
  errorSummary?: string | null;
  sourceLabel?: string;
}

export function SyncStatus({
  lastSyncedAt,
  status,
  isStale = false,
  errorSummary = null,
  sourceLabel = "Neon Snapshots",
}: SyncStatusProps) {
  const isWarning = isStale || status === "PARTIAL" || status === "FAILED";

  return (
    <div
      className={`${styles.syncBar} ${isWarning ? styles.syncBarStale : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.syncMeta}>
        <span
          className={`badge ${
            status === "FAILED"
              ? "badge-negative"
              : isWarning
                ? "badge-warning"
                : lastSyncedAt
                  ? "badge-positive"
                  : "badge-accent"
          }`}
        >
          {isWarning ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
          {status === "FAILED"
            ? "Last Sync Failed"
            : status === "PARTIAL"
              ? "Partial Sync"
              : isStale
                ? "Stale Snapshot"
                : lastSyncedAt
                  ? "Synced"
                  : "Not Synced Yet"}
        </span>
        <span className="text-muted">
          {errorSummary
            ? errorSummary
            : lastSyncedAt
              ? "Consolidated from persisted Neon balance and price snapshots."
              : "Run Sync Portfolio Now to capture your first real historical snapshot."}
        </span>
      </div>

      <div className={styles.syncMeta}>
        {lastSyncedAt ? (
          <span
            className="mono text-muted"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
          >
            <Clock size={13} aria-hidden="true" />
            {formatUtcTimestamp(lastSyncedAt)}
          </span>
        ) : null}
        <span className="badge">{sourceLabel}</span>
      </div>
    </div>
  );
}
