import { useChat } from "@ai-sdk/react";
import type { Agent } from "@central-agentes/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport } from "ai";
import { useMemo } from "react";
import { MessageScrollerProvider } from "@/components/ui/message-scroller";
import { useUpdateAgent } from "@/features/agents/agents-api";
import { chatFetch } from "@/lib/api-client";
import type { ChatUIMessage } from "../types";
import { ChatComposer } from "./chat-composer";
import { ChatHeader } from "./chat-header";
import { MessageList } from "./message-list";
import { ModelSelector } from "./model-selector";
import { TestEnvironmentBanner } from "./test-environment-banner";

type ConversationViewProps = {
  conversationId: string;
  initialMessages: ChatUIMessage[];
  agent: Agent;
};

export function ConversationView({
  conversationId,
  initialMessages,
  agent,
}: ConversationViewProps) {
  const queryClient = useQueryClient();
  const updateAgent = useUpdateAgent();
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: `/api/conversations/${conversationId}/chat`,
        // Erro antes do stream chega ao useChat como ApiError legível.
        fetch: chatFetch,
        prepareSendMessagesRequest: ({ messages, trigger }) => ({
          body: {
            message: messages.at(-1),
            trigger,
            fileId: messages.at(-1)?.metadata?.file?.id,
            skipFiles: messages.at(-1)?.metadata?.skipFiles,
          },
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
        <ChatHeader agent={agent}>
          <ModelSelector
            modelId={agent.modelId}
            streaming={streaming}
            saving={updateAgent.isPending}
            onChange={(modelId) =>
              updateAgent.mutate({ id: agent.id, input: { modelId } })
            }
          />
        </ChatHeader>
        {updateAgent.error && (
          <p role="alert" className="px-4 py-2 text-sm text-destructive">
            Não foi possível trocar o modelo. {updateAgent.error.message}
          </p>
        )}
        <TestEnvironmentBanner />
        <MessageList
          conversationId={conversationId}
          messages={messages}
          isStreaming={streaming}
          error={error}
          onRetry={updateAgent.isPending ? undefined : () => regenerate()}
        />
        <ChatComposer
          conversationId={conversationId}
          files={[
            ...new Map(
              messages.flatMap((m) =>
                m.metadata?.file
                  ? [[m.metadata.file.id, m.metadata.file] as const]
                  : [],
              ),
            ).values(),
          ]}
          status={status}
          savingModel={updateAgent.isPending}
          recent={
            messages.findLast((m) => m.role === "user" && m.metadata?.file)
              ?.metadata?.file
          }
          onSend={(text, file, skipFiles) =>
            sendMessage({
              text,
              metadata: file ? { file } : skipFiles ? { skipFiles } : undefined,
            })
          }
          onStop={stop}
        />
      </section>
    </MessageScrollerProvider>
  );
}
