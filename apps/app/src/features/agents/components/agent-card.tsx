import {
  AGENT_DEPARTMENT_LABELS,
  type Agent,
} from "@central-agentes/contracts";
import { FlameIcon, PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "./agent-avatar";

type AgentCardProps = {
  agent: Agent;
  modelLabel: string;
  showDepartment?: boolean;
  onEdit: () => void;
  onChat: () => void;
  chatDisabled?: boolean;
};

export function AgentCard({
  agent,
  modelLabel,
  showDepartment = false,
  onEdit,
  onChat,
  chatDisabled = false,
}: AgentCardProps) {
  const departmentLabel = agent.department
    ? AGENT_DEPARTMENT_LABELS[agent.department]
    : null;

  return (
    <article className="group flex items-start gap-3.5 rounded-xl p-2 transition-colors hover:bg-accent/50">
      <AgentAvatar
        name={agent.name}
        avatarUrl={agent.avatarUrl}
        className="mt-0.5 size-11 shrink-0 rounded-xl after:rounded-xl"
        imageClassName="rounded-xl p-0.5"
      />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {agent.name}
            </h3>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
              {showDepartment && departmentLabel && (
                <>
                  <span className="font-medium text-foreground/80">
                    {departmentLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="truncate">{modelLabel}</span>
              {agent.usageCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <FlameIcon className="size-3 text-orange-500" />
                    {agent.usageCount} {agent.usageCount === 1 ? "uso" : "usos"}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onEdit}
              aria-label={`Editar ${agent.name}`}
              className="size-8 rounded-full text-muted-foreground opacity-70 transition-opacity hover:text-foreground group-hover:opacity-100"
            >
              <PencilIcon className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onChat}
              disabled={chatDisabled}
              className="rounded-full px-3.5 text-xs font-medium"
            >
              Conversar
            </Button>
          </div>
        </div>

        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {agent.description ?? "Sem descrição cadastrada."}
        </p>
      </div>
    </article>
  );
}
