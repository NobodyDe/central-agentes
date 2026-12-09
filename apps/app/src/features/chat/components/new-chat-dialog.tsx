import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAgents } from "../../agents/agents-api";

type NewChatDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: (agentId: string) => Promise<void>;
  onCreateAgent: () => void;
};

export function NewChatDialog({
  open,
  onOpenChange,
  onStart,
  onCreateAgent,
}: NewChatDialogProps) {
  const agents = useAgents();
  const [agentId, setAgentId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      await onStart(agentId);
      onOpenChange(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível criar a conversa.",
      );
    } finally {
      setPending(false);
    }
  }

  const noAgents = agents.data?.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo chat</DialogTitle>
          <DialogDescription>
            Escolha o agente com quem você quer conversar.
          </DialogDescription>
        </DialogHeader>

        {agents.isPending && (
          <p className="text-sm text-muted-foreground">Carregando agentes...</p>
        )}
        {agents.isError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os agentes.
          </p>
        )}
        {noAgents && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Você ainda não tem agentes. Crie um para começar a conversar.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onCreateAgent();
              }}
            >
              Novo agente
            </Button>
          </div>
        )}
        {agents.data && agents.data.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="new-chat-agent">Agente</Label>
            <Select value={agentId} onValueChange={setAgentId}>
              <SelectTrigger id="new-chat-agent" className="w-full">
                <SelectValue placeholder="Escolha um agente" />
              </SelectTrigger>
              <SelectContent>
                {agents.data.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={start}
            disabled={!agentId || pending || noAgents}
          >
            {pending ? "Criando..." : "Iniciar conversa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
