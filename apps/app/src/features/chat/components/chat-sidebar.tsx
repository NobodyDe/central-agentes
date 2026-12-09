import { Folder } from "lucide-react";
import { useState } from "react";
import type { ChatAgentItem, ChatFilterTab, ChatProject } from "../types";
import { ChatEmptyState } from "./chat-empty-state";
import { ChatSidebarHeader } from "./chat-sidebar-header";
import { ChatSidebarItem } from "./chat-sidebar-item";
import { ChatSidebarTabs } from "./chat-sidebar-tabs";

interface ChatSidebarProps {
  chats: ChatAgentItem[];
  projects: ChatProject[];
  selectedChatId?: string | null;
  onSelectChat?: (chatId: string) => void;
  onCreateAgent?: () => void;
  onCreateProject?: () => void;
}

export function ChatSidebar({
  chats,
  projects,
  selectedChatId,
  onSelectChat,
  onCreateAgent,
  onCreateProject,
}: ChatSidebarProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<ChatFilterTab>("all");

  const normalizedSearch = search.trim().toLowerCase();

  const filteredChats = chats.filter((chat) => {
    const matchesSearch =
      !normalizedSearch ||
      chat.name.toLowerCase().includes(normalizedSearch) ||
      chat.lastMessage.toLowerCase().includes(normalizedSearch);

    const matchesTab = activeTab === "all" || chat.unreadCount > 0;

    return matchesSearch && matchesTab;
  });

  const ungroupedChats = filteredChats.filter((chat) => !chat.projectId);
  const hasAnyContent = filteredChats.length > 0 || projects.length > 0;

  return (
    <aside className="flex h-svh w-76 shrink-0 flex-col border-r border-border bg-background">
      <ChatSidebarHeader
        search={search}
        onSearchChange={setSearch}
        onCreateAgent={onCreateAgent}
        onCreateProject={onCreateProject}
      />

      <ChatSidebarTabs activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex flex-1 flex-col overflow-y-auto px-2 py-3">
        <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">
          Chats
        </p>

        {!hasAnyContent ? (
          <ChatEmptyState
            message={
              normalizedSearch
                ? "Nenhum resultado encontrado"
                : "Nenhum chat ainda"
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {ungroupedChats.length > 0 ? (
              <div className="flex flex-col gap-1">
                {ungroupedChats.map((chat) => (
                  <ChatSidebarItem
                    key={chat.id}
                    chat={chat}
                    isSelected={selectedChatId === chat.id}
                    onSelect={onSelectChat}
                  />
                ))}
              </div>
            ) : null}

            {projects.map((project) => {
              const projectChats = filteredChats.filter(
                (chat) => chat.projectId === project.id,
              );

              return (
                <section key={project.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {project.name}
                      {projectChats.length > 0 ? (
                        <span className="ml-1.5 font-normal text-muted-foreground">
                          ({projectChats.length})
                        </span>
                      ) : null}
                    </span>
                    <Folder className="size-4 shrink-0 text-muted-foreground" />
                  </div>

                  {projectChats.map((chat) => (
                    <ChatSidebarItem
                      key={chat.id}
                      chat={chat}
                      isSelected={selectedChatId === chat.id}
                      onSelect={onSelectChat}
                    />
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
