"use client";

import { useState, type FormEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSendMessage } from "../hooks/use-send-message";
import { MESSAGE_MAX_LENGTH } from "../schemas";

type Props = { conversationId: string; disabledReason?: string; onTyping: (isTyping?: boolean) => void };

/** Enter sends, Shift+Enter adds a line. A message that could not be sent comes back in the field. */
export function MessageComposer({ conversationId, disabledReason, onTyping }: Props) {
  const [content, setContent] = useState("");
  // The field is cleared right away (the bubble shows at once); a failure gives the text back,
  // unless something new was typed meanwhile: then it goes on the line above it.
  const send = useSendMessage(conversationId, (failed) =>
    setContent((current) => (current.trim() ? `${failed}\n${current}` : failed).slice(0, MESSAGE_MAX_LENGTH)),
  );

  if (disabledReason) {
    return <p className="border-t p-4 text-center text-sm text-muted-foreground">{disabledReason}</p>;
  }

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!content.trim()) return;
    send.mutate({ conversationId, content });
    setContent("");
    onTyping(false);
  };

  return (
    <form className="flex items-end gap-2 border-t bg-background p-2 md:p-3" onSubmit={submit}>
      <Textarea
        aria-label="Message"
        className="max-h-32 min-h-11 resize-none text-base md:min-h-10 md:text-sm"
        maxLength={MESSAGE_MAX_LENGTH}
        onChange={(e) => {
          setContent(e.target.value);
          onTyping(e.target.value.length > 0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
        }}
        placeholder="Écris un message…"
        rows={1}
        value={content}
      />
      <Button aria-label="Envoyer" disabled={!content.trim()} size="icon" type="submit">
        <SendHorizontal className="size-5" />
      </Button>
    </form>
  );
}
