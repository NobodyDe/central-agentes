import type { Agent } from "@central-agentes/contracts";
import { PencilIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type AgentCardProps = {
  agent: Agent;
  modelLabel: string;
  onEdit: () => void;
};

export function AgentCard({ agent, modelLabel, onEdit }: AgentCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{agent.name}</CardTitle>
        <CardDescription className="line-clamp-2">
          {agent.description ?? "Sem descrição."}
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onEdit}
            aria-label={`Editar ${agent.name}`}
          >
            <PencilIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <div className="px-4">
        <Badge variant="secondary">{modelLabel}</Badge>
      </div>
    </Card>
  );
}
