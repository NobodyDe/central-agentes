import { useEffect, useRef } from "react";
import { isClientError } from "@/lib/api-client";
import type { ChatUIMessage } from "../types";
import { MessageItem } from "./message-item";

type MessageListProps = {
  messages: ChatUIMessage[];
  isStreaming: boolean;
  error?: Error;
  onRetry: () => void;
};

export function MessageList({
  messages,
  isStreaming,
  error,
  onRetry,
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);
  const lastLength = last?.parts.length ?? 0;
  const hasError = error !== undefined;
  const lastHasText =
    last?.role === "assistant" &&
    last.parts.some((part) => part.type === "text" && part.text !== "");

  // biome-ignore lint/correctness/useExhaustiveDependencies: rola ao chegar mensagem, trecho novo ou erro
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, lastLength, hasError]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {messages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Envie a primeira mensagem para começar.
          </p>
        )}
        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            isStreaming={isStreaming && message.id === last?.id}
          />
        ))}
        {isStreaming && !lastHasText && (
          <p className="text-sm text-muted-foreground">Pensando…</p>
        )}
        {error && (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm"
          >
            <p className="text-destructive">{error.message}</p>
            {/* Pedido recusado (4xx): tentar de novo daria o mesmo erro. */}
            {!isClientError(error) && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-md border border-border bg-background px-3 py-1 text-xs font-medium hover:bg-accent"
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
