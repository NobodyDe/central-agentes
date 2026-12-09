import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useAgents, useModels } from "../agents/agents-api";
import { AgentFormSheet } from "../agents/components/agent-form-sheet";
import {
  useConversationMessages,
  useConversations,
  useCreateConversation,
} from "./chat-api";
import { ChatSidebar } from "./components/chat-sidebar";
import { ConversationView } from "./components/conversation-view";
import { NewChatDialog } from "./components/new-chat-dialog";
import { type ChatUIMessage, toChatAgentItem } from "./types";

const NO_PROJECTS: never[] = [];

function Notice({ children }: { children: string }) {
  return (
    <section className="flex flex-1 items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">{children}</p>
    </section>
  );
}

export function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const conversations = useConversations();
  const createConversation = useCreateConversation();
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [agentSheetOpen, setAgentSheetOpen] = useState(false);

  async function startChat(agentId: string) {
    const created = await createConversation.mutateAsync({ agentId });
    navigate(`/chat/${created.id}`);
  }

  const chats = (conversations.data ?? []).map(toChatAgentItem);

  return (
    <div className="flex h-svh w-full overflow-hidden">
      <ChatSidebar
        chats={chats}
        projects={NO_PROJECTS}
        selectedChatId={conversationId ?? null}
        onSelectChat={(id) => navigate(`/chat/${id}`)}
        onNewChat={() => setNewChatOpen(true)}
        onCreateAgent={() => setAgentSheetOpen(true)}
      />

      {conversationId ? (
        <ConversationPane
          key={conversationId}
          conversationId={conversationId}
        />
      ) : (
        <Notice>Selecione ou crie um chat para iniciar uma conversa.</Notice>
      )}

      <NewChatDialog
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        onStart={startChat}
        onCreateAgent={() => setAgentSheetOpen(true)}
      />
      <AgentFormSheet open={agentSheetOpen} onOpenChange={setAgentSheetOpen} />
    </div>
  );
}

function ConversationPane({ conversationId }: { conversationId: string }) {
  const conversations = useConversations();
  const messages = useConversationMessages(conversationId);
  const agents = useAgents();
  const models = useModels();

  if (messages.isError) {
    return <Notice>{messages.error.message}</Notice>;
  }
  if (messages.isPending || conversations.isPending) {
    return <Notice>Carregando conversa...</Notice>;
  }

  const summary = conversations.data?.find((c) => c.id === conversationId);
  if (!summary) return <Notice>Conversa não encontrada.</Notice>;

  const modelId = agents.data?.find((a) => a.id === summary.agentId)?.modelId;
  const modelLabel = !modelId
    ? ""
    : (models.data?.find((m) => m.id === modelId)?.label ??
      `${modelId} (indisponível)`);

  return (
    <ConversationView
      conversationId={conversationId}
      initialMessages={messages.data as ChatUIMessage[]}
      agentName={summary.agentName}
      modelLabel={modelLabel}
    />
  );
}
