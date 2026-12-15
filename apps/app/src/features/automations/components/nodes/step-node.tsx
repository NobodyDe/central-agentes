import type { NodeProps } from "@xyflow/react";
import { STEP_KINDS } from "../../step-kinds";
import type { StepFlowNode } from "../../types";
import { NodeFrame } from "./node-frame";

export function StepNode({ id, data, selected }: NodeProps<StepFlowNode>) {
  const meta = STEP_KINDS[data.kind];
  const Icon = meta.icon;

  return (
    <NodeFrame
      id={id}
      kindLabel={meta.label}
      selected={selected}
      hasInput={meta.hasInput}
      hasOutput={meta.hasOutput}
    >
      <div className="flex items-start gap-3 p-3.5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            Escolher {meta.label.toLowerCase()}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {meta.description}
          </p>
        </div>
      </div>
      <div className="border-t border-border px-3.5 py-2 text-xs text-muted-foreground">
        A configuração chega em breve.
      </div>
    </NodeFrame>
  );
}
