"use client";

import { formatTime } from "@/lib/format";
import { useEffect, useRef } from "react";
import { Check, CheckCheck, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/app/confirm-dialog";
import { LoadingState } from "@/components/app/loading-state";
import { isPending } from "../cache";
import { useDeleteMessage, useMessages } from "../hooks/use-messages";
import { ChatAvatar } from "./chat-avatar";

type Props = { conversationId: string; myId: string | undefined; showSenders: boolean; typingNames: string[] };

export function MessageList({ conversationId, myId, showSenders, typingNames }: Props) {
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useMessages(conversationId);
  const deleteMessage = useDeleteMessage();
  const confirm = useConfirm();
  const bottom = useRef<HTMLDivElement>(null);
  const messages = data?.pages.toReversed().flatMap((page) => page.messages) ?? [];
  const lastId = messages.at(-1)?.id;
  // Screen readers: only the newest message from someone else is announced (not the history, not mine).
  const lastIncoming = messages.findLast((m) => m.senderId !== myId);
  const announcement = lastIncoming && !lastIncoming.deletedForAll ? `${lastIncoming.senderName} : ${lastIncoming.content}` : "";

  // Follow the newest message (not when older pages are prepended).
  // Braces: recent browsers make scrollIntoView return a Promise, which React would call as the cleanup.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lastId, typingNames.length]);

  if (isLoading) return <LoadingState rows={4} className="flex-1 p-4" />;

  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
      {hasNextPage && (
        <Button className="mx-auto block" disabled={isFetchingNextPage} onClick={() => fetchNextPage()} size="sm" variant="ghost">
          Charger les messages précédents
        </Button>
      )}
      {messages.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Aucun message. Lance la discussion !</p>}

      {messages.map((m) => {
        const mine = m.senderId === myId;
        const pending = isPending(m);
        return (
          <div className={cn("group flex items-end gap-2", mine && "flex-row-reverse")} key={m.id}>
            {showSenders && !mine && <ChatAvatar className="size-7" image={m.senderImage} name={m.senderName} />}
            <div
              className={cn(
                "max-w-[75%] rounded-2xl px-3 py-2 text-sm",
                mine ? "bg-primary text-primary-foreground" : "bg-muted",
                pending && "opacity-60",
              )}
            >
              {showSenders && !mine && <p className="text-xs font-semibold opacity-70">{m.senderName}</p>}
              {m.deletedForAll ? (
                <p className="italic opacity-70">Message supprimé</p>
              ) : (
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
              )}
              <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                {formatTime(m.createdAt)}
                {mine && pending && <span className="sr-only">Envoi en cours</span>}
                {mine && !pending &&
                  (m.read ? (
                    <>
                      <CheckCheck className="size-3" aria-hidden />
                      <span className="sr-only">Lu</span>
                    </>
                  ) : (
                    <>
                      <Check className="size-3" aria-hidden />
                      <span className="sr-only">Envoyé</span>
                    </>
                  ))}
              </p>
            </div>
            {!pending && !m.deletedForAll && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  {/* Always visible on touch screens; on desktop it shows on hover / keyboard focus. */}
                  <Button
                    aria-label="Options du message"
                    className="size-9 shrink-0 text-muted-foreground md:size-7 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:data-[state=open]:opacity-100"
                    size="icon"
                    variant="ghost"
                  >
                    <MoreVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={mine ? "end" : "start"}>
                  <DropdownMenuItem onClick={() => deleteMessage.mutate({ messageId: m.id, scope: "me" })}>
                    Supprimer pour moi
                  </DropdownMenuItem>
                  {mine && (
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={async () => {
                        const ok = await confirm({
                          title: "Supprimer ce message pour tout le monde ?",
                          description: "Il sera remplacé par « Message supprimé » chez tous les participants.",
                          confirmLabel: "Supprimer pour tous",
                        });
                        if (ok) deleteMessage.mutate({ messageId: m.id, scope: "all" });
                      }}
                    >
                      Supprimer pour tous
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      })}

      {typingNames.length > 0 && (
        <p className="text-xs italic text-muted-foreground">
          {typingNames.join(", ")} {typingNames.length > 1 ? "écrivent" : "écrit"}...
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <div ref={bottom} />
    </div>
  );
}
