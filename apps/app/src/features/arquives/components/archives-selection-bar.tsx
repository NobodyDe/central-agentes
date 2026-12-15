import { CheckCheck, FolderInput, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ArchivesSelectionBarProps {
  selectedCount: number;
  totalVisibleCount: number;
  onSelectAll: () => void;
  onOpenMoveDialog: () => void;
  onDeleteSelected: () => void;
  onCancel: () => void;
}

export function ArchivesSelectionBar({
  selectedCount,
  totalVisibleCount,
  onSelectAll,
  onOpenMoveDialog,
  onDeleteSelected,
  onCancel,
}: ArchivesSelectionBarProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm">
      <div className="flex items-center gap-3">
        <span className="font-medium text-foreground">
          {selectedCount === 0
            ? "Selecione os arquivos desejados"
            : selectedCount === 1
              ? "1 arquivo selecionado"
              : `${selectedCount} arquivos selecionados`}
        </span>

        {totalVisibleCount > 0 && selectedCount < totalVisibleCount ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onSelectAll}
            className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <CheckCheck className="size-3.5" />
            Selecionar todos
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={selectedCount === 0}
          onClick={onOpenMoveDialog}
          className="h-7 gap-1.5 px-2.5 text-xs"
        >
          <FolderInput className="size-3.5" />
          Mover
        </Button>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={selectedCount === 0}
          onClick={onDeleteSelected}
          className="h-7 gap-1.5 px-2.5 text-xs"
        >
          <Trash2 className="size-3.5" />
          Excluir
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onCancel}
          aria-label="Sair do modo de seleção"
          className="size-7 text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
