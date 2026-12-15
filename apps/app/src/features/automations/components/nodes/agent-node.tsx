import { AGENT_DEPARTMENT_LABELS } from "@central-agentes/contracts";
import type { NodeProps } from "@xyflow/react";
import { CpuIcon } from "lucide-react";
import { modelLabelFor, useModels } from "../../../agents/agents-api";
import { AgentAvatar } from "../../../agents/components/agent-avatar";
import type { AgentFlowNode } from "../../types";
import { NodeFrame } from "./node-frame";

export function AgentNode({ id, data, selected }: NodeProps<AgentFlowNode>) {
  const { agent } = data;
  const models = useModels();
  const departmentLabel = agent.department
    ? AGENT_DEPARTMENT_LABELS[agent.department]
    : "Sem diretoria";

  return (
    <NodeFrame id={id} kindLabel="Agente" selected={selected}>
      <div className="flex items-center gap-3 p-3.5">
        <AgentAvatar
          name={agent.name}
          avatarUrl={agent.avatarUrl}
          className="size-11"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {agent.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {departmentLabel}
          </p>
        </div>
      </div>

      {agent.description && (
        <p className="line-clamp-2 px-3.5 pb-3 text-xs leading-relaxed text-muted-foreground">
          {agent.description}
        </p>
      )}

      <div className="flex items-center gap-1.5 border-t border-border px-3.5 py-2 text-xs text-muted-foreground">
        <CpuIcon className="size-3.5 shrink-0" />
        <span className="truncate">
          {modelLabelFor(models.data, agent.modelId)}
        </span>
      </div>
    </NodeFrame>
  );
}
