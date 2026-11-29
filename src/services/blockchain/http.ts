export interface FetchJsonOptions {
  method?: "GET" | "POST";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_RETRIES = 1;

/**
 * Removes URLs, API key paths, query parameters, and tokens from error messages
 * so provider credentials can never leak into logs, DB error summaries, or API responses.
 */
export function sanitizeProviderError(error: unknown, fallback = "Blockchain provider request failed."): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : fallback;
  const cleaned = raw
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[provider-url]")
    .replace(/([?&](?:api[_-]?key|key|token|secret)=)[^&\s]+/gi, "$1[redacted]")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return fallback;
  }
  return cleaned.slice(0, 220);
}

export async function fetchJsonWithRetry<T>(
  url: string,
  options: FetchJsonOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    fetchImpl = fetch,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`Provider returned HTTP ${response.status}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        throw new Error(`Provider returned HTTP ${response.status}`);
      }

      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (isAbort) {
        lastError = new Error(`Provider request timed out after ${timeoutMs}ms`);
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Provider request failed.");
}

export async function callJsonRpc<TResult>(
  rpcUrl: string,
  method: string,
  params: unknown[],
  fetchImpl?: typeof fetch,
): Promise<TResult> {
  const payload = await fetchJsonWithRetry<{
    jsonrpc?: string;
    id?: number;
    result?: TResult;
    error?: { code?: number; message?: string };
  }>(rpcUrl, {
    method: "POST",
    body: {
      jsonrpc: "2.0",
      id: 1,
      method,
      params,
    },
    fetchImpl,
  });

  if (payload.error) {
    throw new Error(`RPC error (${payload.error.code ?? "unknown"}): ${payload.error.message ?? "request failed"}`);
  }

  if (payload.result === undefined) {
    throw new Error(`RPC method ${method} returned an empty result.`);
  }

  return payload.result;
}
