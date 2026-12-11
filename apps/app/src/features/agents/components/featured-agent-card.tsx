import {
  AGENT_DEPARTMENT_LABELS,
  type Agent,
} from "@central-agentes/contracts";
import { cn } from "cn";
import { FlameIcon, PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { featuredBannerGradient } from "../agent-avatars";
import { AgentAvatar } from "./agent-avatar";

type FeaturedAgentCardProps = {
  agent: Agent;
  onEdit: () => void;
  onChat: () => void;
  chatDisabled?: boolean;
};

export function FeaturedAgentCard({
  agent,
  onEdit,
  onChat,
  chatDisabled = false,
}: FeaturedAgentCardProps) {
  const departmentLabel = agent.department
    ? AGENT_DEPARTMENT_LABELS[agent.department]
    : "Geral";

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card p-2.5 transition-colors hover:border-border">
      <div
        className={cn(
          "relative flex h-32 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br",
          featuredBannerGradient(agent.department, agent.id),
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onEdit}
          aria-label={`Editar ${agent.name}`}
          className="absolute top-2 right-2 size-7 rounded-full bg-background/60 text-foreground/80 opacity-0 backdrop-blur-sm transition-opacity hover:bg-background/90 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        >
          <PencilIcon className="size-3.5" />
        </Button>

        <AgentAvatar
          name={agent.name}
          avatarUrl={agent.avatarUrl}
          fallbackIcon
          className="size-20 bg-transparent shadow-none transition-transform duration-300 after:border-0 group-hover:scale-105"
          imageClassName="p-0 drop-shadow-md"
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-1 pt-3 pb-1">
        <div className="min-w-0 space-y-0.5">
          <h3 className="truncate text-sm font-semibold text-foreground">
            {agent.name}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">{departmentLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex shrink-0 items-center gap-0.5">
              <FlameIcon className="size-3 text-orange-500" />
              {agent.usageCount}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onChat}
          disabled={chatDisabled}
          className="shrink-0 rounded-full px-3.5 text-xs font-medium"
        >
          Conversar
        </Button>
      </div>
    </article>
  );
}
