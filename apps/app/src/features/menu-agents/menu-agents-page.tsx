import type { Agent } from "@central-agentes/contracts";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { useAgents, useModels } from "../agents/agents-api";
import { AgentCard } from "../agents/components/agent-card";
import { AgentFormSheet } from "../agents/components/agent-form-sheet";
import { useCreateConversation } from "../chat/chat-api";

export function MenuAgentsPage() {
  const agents = useAgents();
  const models = useModels();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | undefined>();
  const [chatError, setChatError] = useState<string | null>(null);
  const navigate = useNavigate();
  const createConversation = useCreateConversation();

  async function openChat(agent: Agent) {
    setChatError(null);
    try {
      const created = await createConversation.mutateAsync({
        agentId: agent.id,
      });
      navigate(`/chat/${created.id}`);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Não foi possível criar a conversa.",
      );
    }
  }

  function openNew() {
    setEditing(undefined);
    setSheetOpen(true);
  }

  function openEdit(agent: Agent) {
    setEditing(agent);
    setSheetOpen(true);
  }

  function modelLabel(modelId: string) {
    const found = models.data?.find((m) => m.id === modelId);
    return found ? found.label : `${modelId} (indisponível)`;
  }

  return (
    <section className="space-y-6 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Menu Principal
          </h1>
          <p className="text-sm text-muted-foreground">
            Visão geral dos agentes disponíveis.
          </p>
        </div>
        <Button type="button" onClick={openNew}>
          <PlusIcon />
          Novo agente
        </Button>
      </header>

      {agents.isPending && (
        <p className="text-sm text-muted-foreground">Carregando agentes...</p>
      )}
      {agents.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os agentes.
        </p>
      )}
      {chatError && (
        <p role="alert" className="text-sm text-destructive">
          {chatError}
        </p>
      )}
      {agents.data && agents.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhum agente ainda. Crie o primeiro.
        </p>
      )}
      {agents.data && agents.data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {agents.data.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              modelLabel={modelLabel(agent.modelId)}
              onEdit={() => openEdit(agent)}
              onChat={() => openChat(agent)}
            />
          ))}
        </div>
      )}

      <AgentFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        agent={editing}
      />
    </section>
  );
}
