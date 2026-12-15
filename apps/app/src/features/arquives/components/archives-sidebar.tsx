import type { Agent } from "@central-agentes/contracts";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Clock,
  FolderPlus,
  Inbox,
  Search,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { ArchiveFolder, ArchiveScope } from "../types";
import { ArchivesAgentItem } from "./archives-agent-item";

const INITIAL_VISIBLE_AGENTS = 5;

interface ArchivesSidebarProps {
  agents: Agent[];
  isLoadingAgents: boolean;
  scope: ArchiveScope;
  canGoBack: boolean;
  canGoForward: boolean;
  searchQuery: string;
  searchPlaceholder: string;
  totalFilesCount: number;
  unfolderedFilesCount: number;
  foldersByAgent: Map<string, ArchiveFolder[]>;
  fileCountByAgent: Map<string, number>;
  fileCountByFolder: Map<string, number>;
  favoriteAgentIds: Set<string>;
  showAllAgents: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onSearchChange: (value: string) => void;
  onNavigate: (scope: ArchiveScope) => void;
  onToggleFavoriteAgent: (agentId: string) => void;
  onToggleShowAllAgents: () => void;
  onOpenCreateFolder: (agentId?: string) => void;
}

export function ArchivesSidebar({
  agents,
  isLoadingAgents,
  scope,
  canGoBack,
  canGoForward,
  searchQuery,
  searchPlaceholder,
  totalFilesCount,
  unfolderedFilesCount,
  foldersByAgent,
  fileCountByAgent,
  fileCountByFolder,
  favoriteAgentIds,
  showAllAgents,
  onGoBack,
  onGoForward,
  onSearchChange,
  onNavigate,
  onToggleFavoriteAgent,
  onToggleShowAllAgents,
  onOpenCreateFolder,
}: ArchivesSidebarProps) {
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const visibleAgents = showAllAgents
    ? agents
    : agents.slice(0, INITIAL_VISIBLE_AGENTS);

  const activeAgentId =
    scope.kind === "agent" || scope.kind === "folder" ? scope.agentId : null;
  const activeAgentOutsideSlice =
    !showAllAgents && activeAgentId
      ? agents
          .slice(INITIAL_VISIBLE_AGENTS)
          .find((agent) => agent.id === activeAgentId)
      : undefined;

  const displayedAgents = activeAgentOutsideSlice
    ? [...visibleAgents, activeAgentOutsideSlice]
    : visibleAgents;

  const hasOverflowAgents = agents.length > INITIAL_VISIBLE_AGENTS;

  const updateScrollFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setHasMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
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
    <aside className="flex h-svh w-72 shrink-0 flex-col border-r border-border/70 bg-sidebar text-sidebar-foreground">
      <div className="flex h-12 shrink-0 items-center gap-1 px-3">
        <button
          type="button"
          onClick={onGoBack}
          disabled={!canGoBack}
          aria-label="Voltar"
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={onGoForward}
          disabled={!canGoForward}
          aria-label="Avançar"
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
        >
          <ArrowRight className="size-4" />
        </button>
      </div>

      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label="Pesquisar arquivos"
            className="h-9 rounded-lg border-border/60 bg-card/80 pl-8 text-sm placeholder:text-muted-foreground/80"
          />
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={updateScrollFade}
          className="no-scrollbar flex h-full flex-col gap-5 overflow-y-auto overscroll-contain scroll-smooth px-2 pb-6"
        >
          <nav aria-label="Filtros rápidos" className="flex flex-col gap-0.5">
            <SmartViewButton
              icon={<Archive className="size-4 shrink-0" />}
              label="Todos os arquivos"
              count={totalFilesCount}
              active={scope.kind === "all"}
              onClick={() => onNavigate({ kind: "all" })}
            />
            <SmartViewButton
              icon={<Clock className="size-4 shrink-0" />}
              label="Recentes"
              active={scope.kind === "recent"}
              onClick={() => onNavigate({ kind: "recent" })}
            />
            <SmartViewButton
              icon={<Inbox className="size-4 shrink-0" />}
              label="Fora de pastas"
              count={unfolderedFilesCount}
              active={scope.kind === "unfoldered"}
              onClick={() => onNavigate({ kind: "unfoldered" })}
            />
          </nav>

          <section aria-label="Agentes" className="flex flex-col gap-1">
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-xs font-medium text-muted-foreground">
                Agentes
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCreateFolder(activeAgentId ?? undefined)
                    }
                    aria-label="Criar nova pasta"
                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                  >
                    <FolderPlus className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Nova pasta</TooltipContent>
              </Tooltip>
            </div>

            {isLoadingAgents ? (
              <div className="flex flex-col gap-1.5 px-2">
                <Skeleton className="h-7 w-full rounded-lg" />
                <Skeleton className="h-7 w-full rounded-lg" />
                <Skeleton className="h-7 w-4/5 rounded-lg" />
              </div>
            ) : displayedAgents.length === 0 ? (
              <p className="px-2 py-2 text-xs text-muted-foreground">
                Nenhum agente disponível.
              </p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {displayedAgents.map((agent) => (
                  <ArchivesAgentItem
                    key={agent.id}
                    agent={agent}
                    folders={foldersByAgent.get(agent.id) ?? []}
                    fileCount={fileCountByAgent.get(agent.id) ?? 0}
                    fileCountByFolder={fileCountByFolder}
                    scope={scope}
                    isFavorite={favoriteAgentIds.has(agent.id)}
                    onSelectAgent={(agentId) =>
                      onNavigate({ kind: "agent", agentId })
                    }
                    onSelectFolder={(agentId, folderId) =>
                      onNavigate({ kind: "folder", agentId, folderId })
                    }
                    onToggleFavorite={onToggleFavoriteAgent}
                    onCreateFolderForAgent={(agentId) =>
                      onOpenCreateFolder(agentId)
                    }
                  />
                ))}

                {hasOverflowAgents ? (
                  <button
                    type="button"
                    onClick={onToggleShowAllAgents}
                    className="mt-1 flex h-8 items-center gap-2 rounded-lg px-2 text-left text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
                  >
                    <Users className="size-4 shrink-0" />
                    <span>
                      {showAllAgents
                        ? "Mostrar menos agentes"
                        : `Todos os ${agents.length} agentes`}
                    </span>
                  </button>
                ) : null}
              </div>
            )}
          </section>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0E0E0E] via-[#0E0E0E]/80 to-transparent transition-opacity duration-200",
            hasMoreBelow ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </aside>
  );
}

interface SmartViewButtonProps {
  icon: React.ReactNode;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}

function SmartViewButton({
  icon,
  label,
  count,
  active,
  onClick,
}: SmartViewButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-lg px-2 text-left text-sm transition-colors outline-none",
        active
          ? "bg-sidebar-accent font-medium text-foreground"
          : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground",
      )}
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {typeof count === "number" && count > 0 ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          {count}
        </span>
      ) : null}
    </button>
  );
}
