"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth-client";
import { queryKeys } from "@/lib/query/keys";
import { useActionMutation } from "@/lib/query/use-action-mutation";
import { sendMessage } from "../actions/messages";
import { insertMessage, isPending, PENDING_PREFIX, setMessages, updateMessages } from "../cache";
import type { MessagesData } from "../types";

/** Removes the optimistic bubble of a failed send, and only it (messages received meanwhile stay). */
function removePending(data: MessagesData | undefined, content: string) {
  let removed = false;
  return updateMessages(data, (messages) =>
    messages.filter((m) => {
      if (removed || !isPending(m) || m.content !== content) return true;
      removed = true;
      return false;
    }),
  );
}

/**
 * Sends a message with an optimistic bubble. The server response (or the socket event, whichever
 * comes first) replaces it. A failure removes the bubble, shows the error in a toast and calls
 * `onFailed` with the text so the composer can give it back.
 */
export function useSendMessage(conversationId: string, onFailed?: (content: string) => void) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useActionMutation(sendMessage, {
    toast: "errors",
    optimistic: {
      queryKey: queryKeys.chat.messages(conversationId),
      update: (old, input) =>
        insertMessage(old as MessagesData | undefined, {
          id: `${PENDING_PREFIX}${crypto.randomUUID()}`,
          conversationId,
          content: input.content.trim(),
          senderId: session?.user.id ?? "",
          senderName: session?.user.name ?? "",
          senderImage: session?.user.image ?? null,
          createdAt: new Date().toISOString(),
          read: false,
          deletedForAll: false,
        }),
      rollback: (current, input) => removePending(current as MessagesData | undefined, input.content.trim()),
    },
    onSuccess: (message) => setMessages(queryClient, conversationId, (data) => insertMessage(data, message)),
    onError: (_error, input) => onFailed?.(input.content),
    // Sent before the conversation finished loading: the optimistic update cancelled that first load
    // (and had nothing to add the message to), so load it now, the new message included.
    onSettled: () => {
      const key = queryKeys.chat.messages(conversationId);
      if (queryClient.getQueryData(key) === undefined) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
