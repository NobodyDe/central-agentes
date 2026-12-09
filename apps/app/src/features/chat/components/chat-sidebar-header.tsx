import { Bot, Filter, MessageSquarePlus, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatSidebarHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  onNewChat?: () => void;
  onCreateAgent?: () => void;
}

export function ChatSidebarHeader({
  search,
  onSearchChange,
  onNewChat,
  onCreateAgent,
}: ChatSidebarHeaderProps) {
  return (
    <div className="flex items-center gap-2 p-3">
      <div className="flex h-9 flex-1 items-center gap-2 rounded-full border border-border/70 bg-muted/50 px-3 transition-colors focus-within:border-ring">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar"
          aria-label="Buscar agente ou conversa"
          className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <button
          type="button"
          aria-label="Filtrar conversas"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <Filter className="size-4" />
        </button>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="icon"
            aria-label="Novo chat ou novo agente"
            className="size-9 shrink-0 rounded-full bg-foreground text-background hover:bg-foreground/90"
          >
            <Plus className="size-4" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="min-w-44 rounded-xl p-1.5"
        >
          {onNewChat ? (
            <DropdownMenuItem
              onSelect={onNewChat}
              className="cursor-pointer gap-2.5 rounded-lg px-2.5 py-2"
            >
              <MessageSquarePlus className="size-4" />
              <span>Novo chat</span>
            </DropdownMenuItem>
          ) : null}
          {onCreateAgent ? (
            <DropdownMenuItem
              onSelect={onCreateAgent}
              className="cursor-pointer gap-2.5 rounded-lg px-2.5 py-2"
            >
              <Bot className="size-4" />
              <span>Novo agente</span>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
