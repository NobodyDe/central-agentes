import type { Agent } from "@central-agentes/contracts";
import { Folder, Inbox } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ArchiveFolder } from "../types";

const UNFOLDERED_VALUE = "__unfoldered__";

interface MoveFilesDialogProps {
  open: boolean;
  selectedCount: number;
  folders: ArchiveFolder[];
  agentsById: Map<string, Agent>;
  onOpenChange: (open: boolean) => void;
  onConfirmMove: (targetFolderId: string | null) => void;
}

export function MoveFilesDialog({
  open,
  selectedCount,
  folders,
  agentsById,
  onOpenChange,
  onConfirmMove,
}: MoveFilesDialogProps) {
  const [selectedTarget, setSelectedTarget] =
    useState<string>(UNFOLDERED_VALUE);

  useEffect(() => {
    if (open) {
      setSelectedTarget(UNFOLDERED_VALUE);
    }
  }, [open]);

  function handleConfirm() {
    onConfirmMove(selectedTarget === UNFOLDERED_VALUE ? null : selectedTarget);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mover arquivos</DialogTitle>
          <DialogDescription>
            Escolha o destino para{" "}
            {selectedCount === 1
              ? "o arquivo selecionado"
              : `os ${selectedCount} arquivos selecionados`}
            .
          </DialogDescription>
        </DialogHeader>

        <div className="no-scrollbar flex max-h-64 flex-col gap-1 overflow-y-auto py-1">
          <button
            type="button"
            onClick={() => setSelectedTarget(UNFOLDERED_VALUE)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
              selectedTarget === UNFOLDERED_VALUE
                ? "border-primary/60 bg-accent text-foreground"
                : "border-transparent hover:bg-accent/50 text-muted-foreground hover:text-foreground",
            )}
          >
            <Inbox className="size-4 shrink-0" />
            <span className="font-medium">Fora de pastas</span>
          </button>

          {folders.map((folder) => {
            const agentName = agentsById.get(folder.agentId)?.name;
            const isActive = selectedTarget === folder.id;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedTarget(folder.id)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  isActive
                    ? "border-primary/60 bg-accent text-foreground"
                    : "border-transparent hover:bg-accent/50 text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Folder className="size-4 shrink-0" />
                  <span className="truncate font-medium">{folder.name}</span>
                </span>
                {agentName ? (
                  <span className="shrink-0 truncate text-xs text-muted-foreground">
                    {agentName}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={handleConfirm}>
            Mover aqui
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
