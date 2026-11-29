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
  const isFailed = status === "FAILED";
  const isWarning = !isFailed && (isStale || status === "PARTIAL");

  return (
    <div
      className={`${styles.syncBar} ${
        isFailed ? styles.syncBarFailed : isWarning ? styles.syncBarStale : ""
      }`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.syncMeta}>
        <span
          className={`badge ${
            isFailed
              ? "badge-negative"
              : isWarning
                ? "badge-warning"
                : lastSyncedAt
                  ? "badge-positive"
                  : "badge-accent"
          }`}
        >
          {isFailed || isWarning ? (
            <AlertTriangle size={12} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={12} aria-hidden="true" />
          )}
          {isFailed
            ? "Last Sync Failed"
            : status === "PARTIAL"
              ? "Partial Sync"
              : isStale
                ? "Stale Snapshot"
                : lastSyncedAt
                  ? "Synced"
                  : "Not Synced Yet"}
        </span>
        <span className={styles.syncDescription}>
          {errorSummary
            ? errorSummary
            : lastSyncedAt
              ? "Consolidated from persisted Neon balance and price snapshots."
              : "Run Sync Portfolio Now to capture your first real historical snapshot."}
        </span>
      </div>

      <div className={styles.syncMeta}>
        {lastSyncedAt ? (
          <span className={`mono ${styles.syncTimestamp}`}>
            <Clock size={13} aria-hidden="true" />
            {formatUtcTimestamp(lastSyncedAt)}
          </span>
        ) : null}
        <span className="badge badge-cyan">{sourceLabel}</span>
      </div>
    </div>
  );
}
