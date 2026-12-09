import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport } from "ai";
import { useMemo } from "react";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { chatFetch } from "@/lib/api-client";
import type { ChatUIMessage } from "../types";
import { ChatComposer } from "./chat-composer";
import { MessageList } from "./message-list";
import { TestEnvironmentBanner } from "./test-environment-banner";

type ConversationViewProps = {
  conversationId: string;
  initialMessages: ChatUIMessage[];
  agentName: string;
  modelLabel: string;
};

export function ConversationView({
  conversationId,
  initialMessages,
  agentName,
  modelLabel,
}: ConversationViewProps) {
  const queryClient = useQueryClient();
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: `/api/conversations/${conversationId}/chat`,
        // Erro antes do stream chega ao useChat como ApiError legível.
        fetch: chatFetch,
        prepareSendMessagesRequest: ({ messages, trigger }) => ({
          body: { message: messages.at(-1), trigger },
        }),
      }),
    [conversationId],
  );

  const { messages, sendMessage, regenerate, stop, status, error } =
    useChat<ChatUIMessage>({
      id: conversationId,
      messages: initialMessages,
      transport,
      // Fim de cada resposta (inclui parada e erro): atualiza título e ordem.
      // Só a lista: o histórico aberto já está no useChat.
      onFinish: () =>
        queryClient.invalidateQueries({
          queryKey: ["conversations"],
          exact: true,
        }),
    });

  const streaming = status === "submitted" || status === "streaming";

  return (
    <MessageScrollerProvider autoScroll>
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-border px-4 py-3">
          <h1 className="text-sm font-semibold">{agentName}</h1>
          <p className="text-xs text-muted-foreground">{modelLabel}</p>
        </header>
        <TestEnvironmentBanner />
        <MessageList
          messages={messages}
          isStreaming={streaming}
          error={error}
          onRetry={() => regenerate()}
        />
        <ChatComposer
          status={status}
          onSend={(text) => sendMessage({ text })}
          onStop={stop}
        />
      </section>
    </MessageScrollerProvider>
  );
}
