import type { Agent } from "@central-agentes/contracts";
import {
  Archive,
  ChevronRight,
  Clock,
  FolderPlus,
  Grid2x2,
  Inbox,
  LayoutGrid,
  List,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";
import { cn } from "@/lib/utils";
import type { ArchiveFolder, ArchiveScope, ArchiveViewMode } from "../types";

interface ArchivesHeaderProps {
  scope: ArchiveScope;
  activeAgent: Agent | null;
  activeFolder: ArchiveFolder | null;
  viewMode: ArchiveViewMode;
  isSelectionMode: boolean;
  onSelectAgentScope: (agentId: string) => void;
  onOpenCreateFolder: () => void;
  onChangeViewMode: (mode: ArchiveViewMode) => void;
  onToggleSelectionMode: () => void;
}

export function ArchivesHeader({
  scope,
  activeAgent,
  activeFolder,
  viewMode,
  isSelectionMode,
  onSelectAgentScope,
  onOpenCreateFolder,
  onChangeViewMode,
  onToggleSelectionMode,
}: ArchivesHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 px-4">
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
        {activeAgent ? (
          <>
            <AgentAvatar
              name={activeAgent.name}
              avatarUrl={activeAgent.avatarUrl}
              className="size-5 shrink-0 text-[10px]"
              fallbackIcon
            />
            {activeFolder ? (
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectAgentScope(activeAgent.id)}
                  className="truncate text-muted-foreground transition-colors hover:text-foreground"
                >
                  {activeAgent.name}
                </button>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate font-semibold text-foreground">
                  {activeFolder.name}
                </span>
              </div>
            ) : (
              <span className="truncate font-semibold">{activeAgent.name}</span>
            )}
          </>
        ) : (
          <ScopeFallbackTitle scope={scope} />
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onOpenCreateFolder}
              aria-label="Criar nova pasta"
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <FolderPlus className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Nova pasta</TooltipContent>
        </Tooltip>

        <div className="mx-1 flex items-center gap-0.5">
          <ViewModeButton
            label="Grade grande"
            active={viewMode === "grid-lg"}
            onClick={() => onChangeViewMode("grid-lg")}
            icon={<LayoutGrid className="size-4" />}
          />
          <ViewModeButton
            label="Grade média"
            active={viewMode === "grid-md"}
            onClick={() => onChangeViewMode("grid-md")}
            icon={<Grid2x2 className="size-4" />}
          />
          <ViewModeButton
            label="Lista"
            active={viewMode === "list"}
            onClick={() => onChangeViewMode("list")}
            icon={<List className="size-4" />}
          />
        </div>

        <button
          type="button"
          onClick={onToggleSelectionMode}
          aria-pressed={isSelectionMode}
          className={cn(
            "rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
            isSelectionMode
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
          )}
        >
          {isSelectionMode ? "Concluir" : "Selecionar"}
        </button>
      </div>
    </header>
  );
}

function ScopeFallbackTitle({ scope }: { scope: ArchiveScope }) {
  if (scope.kind === "recent") {
    return (
      <>
        <Clock className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-semibold">Recentes</span>
      </>
    );
  }
  if (scope.kind === "unfoldered") {
    return (
      <>
        <Inbox className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-semibold">Fora de pastas</span>
      </>
    );
  }
  return (
    <>
      <Archive className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate font-semibold">Todos os arquivos</span>
    </>
  );
}

interface ViewModeButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}

function ViewModeButton({ label, active, onClick, icon }: ViewModeButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={active}
          className={cn(
            "flex size-8 items-center justify-center rounded-lg transition-colors",
            active
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
          )}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
