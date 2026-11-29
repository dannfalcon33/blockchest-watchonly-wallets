"use client";

import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import styles from "@/components/dashboard/DashboardComponents.module.css";

interface StatePanelProps {
  variant: "empty" | "error";
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatePanel({
  variant,
  title,
  description,
  actionLabel,
  onAction,
}: StatePanelProps) {
  const isError = variant === "error";

  return (
    <section
      className={`panel ${styles.statePanel} ${isError ? styles.statePanelError : ""}`}
      role={isError ? "alert" : "status"}
    >
      <span className={`badge ${isError ? "badge-negative" : "badge-accent"}`}>
        {isError ? (
          <AlertTriangle size={13} aria-hidden="true" />
        ) : (
          <Inbox size={13} aria-hidden="true" />
        )}
        {isError ? "Sync / Provider Error" : "No Data Yet"}
      </span>
      <h2 className="section-title">{title}</h2>
      <p className={styles.statePanelDesc}>{description}</p>
      {actionLabel && onAction ? (
        <button type="button" className="btn-secondary" onClick={onAction}>
          <RefreshCw size={14} aria-hidden="true" />
          <span>{actionLabel}</span>
        </button>
      ) : null}
    </section>
  );
}
