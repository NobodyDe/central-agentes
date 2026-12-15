import type { Agent } from "@central-agentes/contracts";
import { Folder, Plus, Star } from "lucide-react";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";
import { cn } from "@/lib/utils";
import type { ArchiveFolder, ArchiveScope } from "../types";

interface ArchivesAgentItemProps {
  agent: Agent;
  folders: ArchiveFolder[];
  fileCount: number;
  fileCountByFolder: Map<string, number>;
  scope: ArchiveScope;
  isFavorite: boolean;
  onSelectAgent: (agentId: string) => void;
  onSelectFolder: (agentId: string, folderId: string) => void;
  onToggleFavorite: (agentId: string) => void;
  onCreateFolderForAgent: (agentId: string) => void;
}

export function ArchivesAgentItem({
  agent,
  folders,
  fileCount,
  fileCountByFolder,
  scope,
  isFavorite,
  onSelectAgent,
  onSelectFolder,
  onToggleFavorite,
  onCreateFolderForAgent,
}: ArchivesAgentItemProps) {
  const isAgentActive = scope.kind === "agent" && scope.agentId === agent.id;
  const isFolderInsideAgentActive =
    scope.kind === "folder" && scope.agentId === agent.id;
  const shouldShowFolders =
    folders.length > 0 && (isAgentActive || isFolderInsideAgentActive);

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          "group relative flex h-8 items-center gap-2 rounded-lg px-2 text-sm transition-colors",
          isAgentActive
            ? "bg-sidebar-accent text-foreground font-medium"
            : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground",
        )}
      >
        <button
          type="button"
          onClick={() => onSelectAgent(agent.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none"
        >
          <AgentAvatar
            name={agent.name}
            avatarUrl={agent.avatarUrl}
            className="size-5 shrink-0 text-[10px]"
            fallbackIcon
          />
          <span className="truncate">{agent.name}</span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <div
            className={cn(
              "hidden items-center gap-0.5 group-hover:flex group-focus-within:flex",
              isFavorite && "flex",
            )}
          >
            <button
              type="button"
              onClick={() => onToggleFavorite(agent.id)}
              aria-label={
                isFavorite
                  ? `Remover ${agent.name} dos favoritos`
                  : `Favoritar ${agent.name}`
              }
              aria-pressed={isFavorite}
              className={cn(
                "flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                isFavorite && "text-amber-400 hover:text-amber-300",
              )}
            >
              <Star className={cn("size-3.5", isFavorite && "fill-current")} />
            </button>

            <button
              type="button"
              onClick={() => onCreateFolderForAgent(agent.id)}
              aria-label={`Criar pasta em ${agent.name}`}
              className="hidden size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground group-hover:flex group-focus-within:flex"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          {fileCount > 0 ? (
            <span className="min-w-4 text-right text-xs text-muted-foreground tabular-nums group-hover:hidden group-focus-within:hidden">
              {fileCount}
            </span>
          ) : null}
        </div>
      </div>

      {shouldShowFolders ? (
        <div className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l border-border/70 pl-2">
          {folders.map((folder) => {
            const isFolderActive =
              scope.kind === "folder" && scope.folderId === folder.id;
            const folderCount = fileCountByFolder.get(folder.id) ?? 0;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectFolder(agent.id, folder.id)}
                className={cn(
                  "flex h-7 items-center gap-2 rounded-md px-2 text-left text-xs transition-colors outline-none",
                  isFolderActive
                    ? "bg-sidebar-accent text-foreground font-medium"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <Folder className="size-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                {folderCount > 0 ? (
                  <span className="text-[11px] tabular-nums opacity-75">
                    {folderCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
