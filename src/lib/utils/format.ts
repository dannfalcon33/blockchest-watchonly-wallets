export function formatUsd(
  value: string | number | null | undefined,
  options?: { hidden?: boolean; compact?: boolean },
): string {
  if (options?.hidden) {
    return "••••••";
  }
  if (value === null || value === undefined || value === "") {
    return "Unpriced";
  }

  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return "Unpriced";
  }

  if (options?.compact && Math.abs(numeric) >= 1_000_000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(numeric);
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: numeric < 10 && numeric > 0 ? 4 : 2,
    maximumFractionDigits: numeric < 10 && numeric > 0 ? 4 : 2,
  }).format(numeric);
}

export function formatPercent(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return "—";
  }
  const sign = numeric > 0 ? "+" : "";
  return `${sign}${numeric.toFixed(2)}%`;
}

export function formatQuantity(value: string, options?: { hidden?: boolean }): string {
  if (options?.hidden) {
    return "••••";
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return value;
  }
  if (numeric >= 1_000) {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(numeric);
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(numeric);
}

export function shortenAddress(address: string, head = 8, tail = 6): string {
  if (address.length <= head + tail + 3) {
    return address;
  }
  return `${address.slice(0, head)}...${address.slice(-tail)}`;
}

export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toISOString().replace("T", " ").slice(0, 16)} UTC`;
}
