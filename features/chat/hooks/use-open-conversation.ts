"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useMarkConversationRead } from "./use-conversations";

/** Conversation id -> "a message arrived while it is open on screen". */
const openConversations = new Map<string, () => void>();

/** Debounce of the read receipt while messages keep coming: one server action per burst, not per message. */
const MARK_READ_DELAY_MS = 1_000;

/**
 * Called by the realtime handler for an incoming message. True when the conversation is open on
 * screen: the message is read already (no unread count), the receipt is sent shortly after.
 */
export function readByOpenConversation(conversationId: string) {
  const onIncoming = openConversations.get(conversationId);
  onIncoming?.();
  return Boolean(onIncoming);
}

/**
 * Keeps the open conversation read: marks it read when it opens (or when a refetch finds unread
 * messages), and after a burst of incoming messages (debounced). Mounted by `ConversationView`.
 */
export function useOpenConversation(conversationId: string, unreadCount: number) {
  const { mutate: markRead } = useMarkConversationRead();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const markReadNow = useEffectEvent(() => markRead(conversationId));

  useEffect(() => {
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = undefined;
        markReadNow();
      }, MARK_READ_DELAY_MS);
    };
    openConversations.set(conversationId, schedule);
    return () => {
      if (openConversations.get(conversationId) === schedule) openConversations.delete(conversationId);
      // Closed before the delay: the messages were seen, send the receipt now.
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        timer.current = undefined;
        markReadNow();
      }
    };
  }, [conversationId]);

  useEffect(() => {
    if (unreadCount > 0) markRead(conversationId);
  }, [conversationId, unreadCount, markRead]);
}
