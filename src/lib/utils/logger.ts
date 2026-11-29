import "server-only";

export type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERN = /(password|hash|secret|token|cookie|authorization|api[_-]?key)/i;

function sanitizeFields(fields: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      safe[key] = "[redacted]";
    } else if (typeof value === "string") {
      safe[key] = value.replace(/https?:\/\/[^\s"'<>]+/gi, "[url]");
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

export function logOperationalEvent(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    app: "blockchest",
    level,
    event,
    ...sanitizeFields(fields),
  });

  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.info(payload);
  }
}
