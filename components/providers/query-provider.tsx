"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { FetchError, isRetryableError } from "@/lib/api/fetch-json";

/** Signed-in areas: a 401 there means the session expired. */
const PROTECTED_PATHS = ["/app", "/dashboard"];

let redirectingToSignIn = false;

/** Session expired while using the app: back to the sign-in page (once), then back here. */
function redirectToSignIn() {
  if (redirectingToSignIn || typeof window === "undefined") return;
  const { pathname, search } = window.location;
  if (!PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return;
  redirectingToSignIn = true;
  // A full page load on purpose: it drops the query cache of the expired session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/sign-in?next=${encodeURIComponent(pathname + search)}`);
}

function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof FetchError && error.status === 401) redirectToSignIn();
      },
    }),
    defaultOptions: {
      queries: {
        // 5xx, network errors and 429 only, twice at most: another 4xx answer won't change by asking again.
        retry: (failureCount, error) => failureCount < 2 && isRetryableError(error),
        retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 8_000),
        staleTime: 20 * 1000,
        // A PWA resumed from the background shows fresh data (call-ups, agenda, badges).
        refetchOnWindowFocus: true,
      },
    },
  });
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
