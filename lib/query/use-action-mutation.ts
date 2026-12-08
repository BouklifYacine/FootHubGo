"use client";

import { QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/action";

type Options<TInput, TData> = {
  /** Query keys to invalidate once the action settles. */
  invalidate?: QueryKey[];
  /** Optimistic update of one cached query (rolled back on error). */
  optimistic?: {
    queryKey: QueryKey;
    update: (previous: unknown, input: TInput) => unknown;
    /**
     * Undoes only this update on error, applied to the CURRENT cache (default: the whole cache is
     * restored to its snapshot, which would also drop what other events added meanwhile, e.g. chat
     * messages received while sending).
     */
    rollback?: (current: unknown, input: TInput) => unknown;
  };
  onSuccess?: (data: TData, input: TInput) => void;
  /** After a failure (once the optimistic update is rolled back), with the error shown to the user. */
  onError?: (error: Error, input: TInput) => void;
  /** After success or failure (once the optimistic update is settled). */
  onSettled?: (input: TInput) => void;
  /** Show the action message in a toast (default: true). "errors": only failures (silent success). */
  toast?: boolean | "errors";
};

/** The action never answered (network down, server restarting): `ActionResult` errors are already French. */
const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifie ta connexion et réessaie.";

/**
 * The one way to call a server action from a component:
 * success/error toasts, cache invalidation and optional optimistic update.
 *
 * const deleteEvent = useActionMutation(deleteEventAction, { invalidate: [queryKeys.events.all] });
 * deleteEvent.mutate(event.id);
 */
export function useActionMutation<TInput, TData>(
  action: (input: TInput) => Promise<ActionResult<TData>>,
  { invalidate = [], optimistic, onSuccess, onError, onSettled, toast: showToast = true }: Options<TInput, TData> = {},
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TInput) => {
      let result: ActionResult<TData>;
      try {
        result = await action(input);
      } catch {
        throw new Error(NETWORK_ERROR);
      }
      if (!result.success) throw new Error(result.message);
      return result;
    },
    onMutate: async (input) => {
      if (!optimistic) return undefined;
      await queryClient.cancelQueries({ queryKey: optimistic.queryKey });
      const previous = queryClient.getQueryData(optimistic.queryKey);
      queryClient.setQueryData(optimistic.queryKey, (old: unknown) => optimistic.update(old, input));
      return { previous };
    },
    onError: (error, input, context) => {
      if (optimistic && context) {
        if (optimistic.rollback) {
          const { rollback } = optimistic;
          queryClient.setQueryData(optimistic.queryKey, (current: unknown) => rollback(current, input));
        } else {
          queryClient.setQueryData(optimistic.queryKey, context.previous);
        }
      }
      if (showToast) toast.error(error.message || "Une erreur est survenue");
      onError?.(error, input);
    },
    onSuccess: (result, input) => {
      if (showToast === true) toast.success(result.message);
      onSuccess?.(result.data, input);
    },
    onSettled: (_data, _error, input) => {
      onSettled?.(input);
      return Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}
