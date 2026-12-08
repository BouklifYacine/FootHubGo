"use client";

import { queryKeys } from "@/lib/query/keys";
import { useActionMutation } from "@/lib/query/use-action-mutation";
import { createEvent, deleteEvent, moveEvent, updateEvent } from "../actions";

// Events also feed the home page (next events) and the navigation badges (call-ups to answer).
const invalidate = [queryKeys.events.all, queryKeys.home, queryKeys.me.badges];

export const useCreateEvent = (onSuccess?: (created: { eventId: string; type: string; title: string }) => void) =>
  useActionMutation(createEvent, { invalidate, onSuccess: (data) => onSuccess?.(data) });

export const useUpdateEvent = (onSuccess?: () => void) =>
  useActionMutation(updateEvent, { invalidate, onSuccess });

export const useMoveEvent = () => useActionMutation(moveEvent, { invalidate });

export const useDeleteEvent = (onSuccess?: () => void) =>
  useActionMutation(deleteEvent, { invalidate, onSuccess });
