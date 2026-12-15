import {
  AGENT_DEPARTMENT_LABELS,
  type Agent,
} from "@central-agentes/contracts";
import { AgentAvatar } from "../../agents/components/agent-avatar";

type AgentPickerItemProps = {
  agent: Agent;
  onSelect: (agent: Agent) => void;
};

export function AgentPickerItem({ agent, onSelect }: AgentPickerItemProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(agent)}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <AgentAvatar
        name={agent.name}
        avatarUrl={agent.avatarUrl}
        className="size-9"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {agent.name}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {agent.department
            ? AGENT_DEPARTMENT_LABELS[agent.department]
            : "Sem diretoria"}
        </span>
      </span>
    </button>
  );
}
