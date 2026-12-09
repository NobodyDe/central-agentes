import { useState } from "react";
import { ChatSidebar } from "./components/chat-sidebar";
import type { ChatAgentItem, ChatProject } from "./types";

const INITIAL_CHATS: ChatAgentItem[] = [];
const INITIAL_PROJECTS: ChatProject[] = [];

export function ChatPage() {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);

  return (
    <div className="flex h-svh w-full overflow-hidden">
      <ChatSidebar
        chats={INITIAL_CHATS}
        projects={INITIAL_PROJECTS}
        selectedChatId={selectedChatId}
        onSelectChat={setSelectedChatId}
      />

      <section className="flex flex-1 items-center justify-center p-6">
        <p className="text-sm text-muted-foreground">
          Selecione ou crie um agente para iniciar uma conversa.
        </p>
      </section>
    </div>
  );
}
