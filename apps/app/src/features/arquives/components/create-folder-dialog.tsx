import type { Agent } from "@central-agentes/contracts";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CreateFolderDialogProps {
  open: boolean;
  agents: Agent[];
  defaultAgentId?: string;
  onOpenChange: (open: boolean) => void;
  onCreateFolder: (name: string, agentId: string) => void;
}

export function CreateFolderDialog({
  open,
  agents,
  defaultAgentId,
  onOpenChange,
  onCreateFolder,
}: CreateFolderDialogProps) {
  const [name, setName] = useState("");
  const [agentId, setAgentId] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    const fallbackAgentId = defaultAgentId ?? agents[0]?.id ?? "";
    setAgentId(fallbackAgentId);
  }, [agents, defaultAgentId, open]);

  const canSubmit = name.trim().length > 0 && agentId.length > 0;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    onCreateFolder(name.trim(), agentId);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nova pasta</DialogTitle>
            <DialogDescription>
              Organize os arquivos que o agente tem acesso dentro de uma pasta.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="archive-folder-name">Nome da pasta</Label>
              <Input
                id="archive-folder-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex.: Documentação, Contratos, Prompts..."
                autoFocus
                maxLength={60}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="archive-folder-agent">Agente</Label>
              <Select value={agentId} onValueChange={setAgentId}>
                <SelectTrigger id="archive-folder-agent" className="w-full">
                  <SelectValue placeholder="Selecione um agente" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {agents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              Criar pasta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
