import { Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchiveFolder, ArchiveViewMode } from "../types";

interface FolderCardProps {
  folder: ArchiveFolder;
  fileCount: number;
  agentName?: string;
  showAgentName?: boolean;
  viewMode: ArchiveViewMode;
  onOpen: (folder: ArchiveFolder) => void;
}

function formatFolderCount(count: number): string {
  if (count === 0) return "Vazia";
  if (count === 1) return "1 arquivo";
  return `${count} arquivos`;
}

export function FolderCard({
  folder,
  fileCount,
  agentName,
  showAgentName = false,
  viewMode,
  onOpen,
}: FolderCardProps) {
  const countLabel = formatFolderCount(fileCount);

  if (viewMode === "list") {
    return (
      <button
        type="button"
        onClick={() => onOpen(folder)}
        className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-colors hover:border-border/60 hover:bg-card"
      >
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-muted-foreground transition-colors group-hover:text-foreground">
          <Folder className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {folder.name}
          </p>
          {showAgentName && agentName ? (
            <p className="truncate text-xs text-muted-foreground">
              {agentName}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {countLabel}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(folder)}
      className={cn(
        "group relative flex w-full flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl",
        viewMode === "grid-lg" ? "max-w-68" : "max-w-56",
      )}
    >
      {/* Aba superior da silhueta da pasta */}
      <div className="h-3 w-20 rounded-t-xl border-x border-t border-border/50 bg-accent/65 transition-colors group-hover:bg-accent/85" />

      {/* Corpo principal da pasta */}
      <div className="flex flex-col justify-end rounded-2xl rounded-tl-none border border-border/50 bg-accent/65 pt-16 transition-colors group-hover:border-foreground/15 group-hover:bg-accent/85">
        <div className="rounded-b-2xl rounded-t-xl border-t border-border/50 bg-card/95 px-3.5 py-3">
          <p className="truncate text-sm font-semibold text-foreground">
            {folder.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {showAgentName && agentName
              ? `${countLabel} · ${agentName}`
              : countLabel}
          </p>
        </div>
      </div>
    </button>
  );
}
