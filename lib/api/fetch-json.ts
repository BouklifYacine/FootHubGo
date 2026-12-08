/**
 * Error of a `fetchJson` call: the API `{ message }` (shown by `ErrorState`) + the HTTP status
 * (0 = the server could not be reached), so the query client can decide to retry or redirect.
 */
export class FetchError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "FetchError";
    this.status = status;
  }
}

/**
 * Server errors, network failures and « too many requests » (429: it passes once the window ends)
 * are worth a retry; any other 4xx answer won't change.
 */
export const isRetryableError = (error: unknown) =>
  !(error instanceof FetchError) || error.status === 0 || error.status === 429 || error.status >= 500;

/**
 * Client-side GET helper used by TanStack Query `queryFn`s.
 * Throws a `FetchError` carrying the API `{ message }` so `useQuery` exposes it in `error`.
 */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    // Aborted by TanStack Query (query cancelled): keep the original error.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new FetchError("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.", 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new FetchError(body?.message ?? `Erreur ${response.status}`, response.status);
  }
  return body as T;
}

/** Builds `path?a=1&b=2`, skipping undefined / empty values. */
export function withQuery(path: string, query: Record<string, string | number | boolean | undefined | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
