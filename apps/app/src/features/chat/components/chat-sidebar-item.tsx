import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { ChatAgentItem } from "../types";

interface ChatSidebarItemProps {
  chat: ChatAgentItem;
  isSelected?: boolean;
  onSelect?: (chatId: string) => void;
}

export function ChatSidebarItem({
  chat,
  isSelected = false,
  onSelect,
}: ChatSidebarItemProps) {
  const initial = chat.name.trim()[0]?.toUpperCase() ?? "A";

  return (
    <button
      type="button"
      onClick={() => onSelect?.(chat.id)}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent/70",
        isSelected && "bg-accent",
      )}
    >
      <Avatar className="size-10 shrink-0 rounded-xl">
        <AvatarImage src={chat.avatarUrl} alt={chat.name} />
        <AvatarFallback className="rounded-xl text-xs font-medium">
          {initial}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-foreground">
              {chat.name}
            </span>
            {chat.badge ? (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {chat.badge}
              </span>
            ) : null}
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {chat.lastMessageAt}
          </span>
        </div>

        <p className="truncate text-xs text-muted-foreground">
          {chat.lastMessage}
        </p>
      </div>
    </button>
  );
}
