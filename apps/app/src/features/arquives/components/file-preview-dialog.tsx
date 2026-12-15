import type { Agent } from "@central-agentes/contracts";
import { Folder, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";
import { type ArchiveFile, type ArchiveFolder, formatFileSize } from "../types";

interface FilePreviewDialogProps {
  file: ArchiveFile | null;
  agent: Agent | null;
  folder: ArchiveFolder | null;
  onOpenChange: (open: boolean) => void;
  onDeleteFile: (fileId: string) => void;
}

export function FilePreviewDialog({
  file,
  agent,
  folder,
  onOpenChange,
  onDeleteFile,
}: FilePreviewDialogProps) {
  if (!file) return null;

  const formattedDate = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(file.updatedAt));

  return (
    <Dialog open={Boolean(file)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-6">
            <Badge variant="secondary" className="text-[11px] font-semibold">
              {file.extension}
            </Badge>
            <DialogTitle className="truncate">{file.name}</DialogTitle>
          </div>
          <DialogDescription>
            {formatFileSize(file.sizeBytes)} · Atualizado em {formattedDate}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5 text-xs">
          {agent ? (
            <div className="flex items-center gap-2 text-foreground">
              <AgentAvatar
                name={agent.name}
                avatarUrl={agent.avatarUrl}
                className="size-5 text-[10px]"
                fallbackIcon
              />
              <span className="font-medium">{agent.name}</span>
            </div>
          ) : null}

          <span className="text-border">•</span>

          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Folder className="size-3.5" />
            <span>{folder ? folder.name : "Fora de pastas"}</span>
          </div>
        </div>

        <div className="no-scrollbar max-h-64 overflow-y-auto rounded-xl border border-border/60 bg-sidebar p-4">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground/85">
            {file.previewContent ??
              "Pré-visualização indisponível para este arquivo."}
          </pre>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onDeleteFile(file.id);
              onOpenChange(false);
            }}
            className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
            Excluir arquivo
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
