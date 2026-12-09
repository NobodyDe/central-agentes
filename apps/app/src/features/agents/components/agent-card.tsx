import type { Agent } from "@central-agentes/contracts";
import { MessageSquareIcon, PencilIcon } from "lucide-react";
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
  onChat: () => void;
  chatDisabled?: boolean;
};

export function AgentCard({
  agent,
  modelLabel,
  onEdit,
  onChat,
  chatDisabled = false,
}: AgentCardProps) {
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
      <div className="flex items-center justify-between gap-2 px-4">
        <Badge variant="secondary">{modelLabel}</Badge>
        <Button
          type="button"
          size="sm"
          onClick={onChat}
          disabled={chatDisabled}
        >
          <MessageSquareIcon />
          Conversar
        </Button>
      </div>
    </Card>
  );
}
