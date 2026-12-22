import { Folder } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ChatAgentItem, ChatFilterTab, ChatProject } from "../types";
import { ChatEmptyState } from "./chat-empty-state";
import { ChatSidebarHeader } from "./chat-sidebar-header";
import { ChatSidebarItem, ChatSidebarItemSkeleton } from "./chat-sidebar-item";
import { ChatSidebarTabs } from "./chat-sidebar-tabs";

const SKELETON_PATTERN = [
  { nameWidth: "w-3/5", messageWidth: "w-11/12" },
  { nameWidth: "w-1/2", messageWidth: "w-4/5" },
  { nameWidth: "w-2/3", messageWidth: "w-5/6" },
  { nameWidth: "w-2/5", messageWidth: "w-3/4" },
  { nameWidth: "w-7/12", messageWidth: "w-11/12" },
] as const;

const SKELETON_ITEMS = Array.from({ length: 32 }, (_, index) => ({
  id: `chat-skeleton-${index}`,
  ...SKELETON_PATTERN[index % SKELETON_PATTERN.length],
}));

interface ChatSidebarProps {
  chats: ChatAgentItem[];
  projects: ChatProject[];
  isLoading?: boolean;
  selectedChatId?: string | null;
  onSelectChat?: (chatId: string) => void;
  onNewChat?: () => void;
  onCreateAgent?: () => void;
}

export function ChatSidebar({
  chats,
  projects,
  isLoading = false,
  selectedChatId,
  onSelectChat,
  onNewChat,
  onCreateAgent,
}: ChatSidebarProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<ChatFilterTab>("all");
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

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

  const updateScrollFade = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    setHasMoreBelow(remaining > 2);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    updateScrollFade();

    const resizeObserver = new ResizeObserver(updateScrollFade);
    resizeObserver.observe(el);

    const mutationObserver = new MutationObserver(updateScrollFade);
    mutationObserver.observe(el, { childList: true, subtree: true });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [updateScrollFade]);

  return (
    <aside className="flex h-svh w-76 shrink-0 flex-col border-r border-border bg-background">
      <ChatSidebarHeader
        search={search}
        onSearchChange={setSearch}
        onNewChat={onNewChat}
        onCreateAgent={onCreateAgent}
      />

      <ChatSidebarTabs activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollFade}
          className={cn(
            "no-scrollbar flex h-full flex-col overscroll-contain scroll-smooth px-2 py-3",
            isLoading ? "overflow-hidden pb-0" : "overflow-y-auto pb-6",
          )}
        >
          <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">
            Chats
          </p>

          {isLoading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Carregando chats"
              className="flex flex-col gap-1"
            >
              {SKELETON_ITEMS.map((item) => (
                <ChatSidebarItemSkeleton
                  key={item.id}
                  nameWidth={item.nameWidth}
                  messageWidth={item.messageWidth}
                />
              ))}
            </div>
          ) : !hasAnyContent ? (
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

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background via-background/80 to-transparent transition-opacity duration-200",
            hasMoreBelow ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </aside>
  );
}
