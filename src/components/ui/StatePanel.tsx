"use client";

import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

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
      className="panel"
      role={isError ? "alert" : "status"}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "0.75rem",
        borderColor: isError ? "rgba(255, 70, 85, 0.45)" : undefined,
      }}
    >
      <span className={`badge ${isError ? "badge-negative" : "badge-accent"}`}>
        {isError ? <AlertTriangle size={13} /> : <Inbox size={13} />}
        {isError ? "Sync / Provider Error" : "No Data Yet"}
      </span>
      <h2 className="section-title">{title}</h2>
      <p className="text-muted" style={{ margin: 0, maxWidth: "60ch", fontSize: "0.9rem" }}>
        {description}
      </p>
      {actionLabel && onAction ? (
        <button type="button" className="btn-secondary" onClick={onAction}>
          <RefreshCw size={14} />
          <span>{actionLabel}</span>
        </button>
      ) : null}
    </section>
  );
}
