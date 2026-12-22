import { LoaderCircleIcon, MessageCircleDashedIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { isClientError } from "@/lib/api-client";
import type { ChatUIMessage } from "../types";
import { MessageItem } from "./message-item";

type MessageListProps = {
  conversationId: string;
  messages: ChatUIMessage[];
  isStreaming: boolean;
  error?: Error;
  onRetry?: () => void;
};

export function MessageList({
  conversationId,
  messages,
  isStreaming,
  error,
  onRetry,
}: MessageListProps) {
  const last = messages.at(-1);
  const lastHasText =
    last?.role === "assistant" &&
    last.parts.some((part) => part.type === "text" && part.text !== "");

  if (messages.length === 0 && !error) {
    return (
      <div className="min-h-0 flex-1">
        <Empty className="h-full">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageCircleDashedIcon />
            </EmptyMedia>
            <EmptyTitle>Como posso ajudar hoje?</EmptyTitle>
            <EmptyDescription>
              Envie a primeira mensagem para começar a conversa com o agente.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1">
      <MessageScroller>
        <MessageScrollerViewport>
          <MessageScrollerContent
            aria-busy={isStreaming}
            className="mx-auto w-full max-w-3xl gap-3.5 px-4 py-6"
          >
            {messages.map((message) => (
              <MessageScrollerItem
                key={message.id}
                messageId={message.id}
                scrollAnchor={message.role === "user"}
              >
                <MessageItem
                  conversationId={conversationId}
                  message={message}
                  isStreaming={isStreaming && message.id === last?.id}
                />
              </MessageScrollerItem>
            ))}

            {isStreaming && !lastHasText && (
              <MessageScrollerItem messageId="__thinking__">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-black/6 bg-chat-agent px-4 py-2.5 text-sm text-muted-foreground dark:border-white/6">
                  <LoaderCircleIcon className="size-4 animate-spin" />
                  <span>Pensando…</span>
                </div>
              </MessageScrollerItem>
            )}

            {error && (
              <MessageScrollerItem messageId="__error__">
                <div
                  role="alert"
                  className="flex flex-col items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm"
                >
                  <p className="text-destructive">{error.message}</p>
                  {/* Pedido recusado (4xx): tentar de novo daria o mesmo erro. */}
                  {!isClientError(error) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!onRetry}
                      onClick={onRetry}
                    >
                      Tentar de novo
                    </Button>
                  )}
                </div>
              </MessageScrollerItem>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </div>
  );
}
