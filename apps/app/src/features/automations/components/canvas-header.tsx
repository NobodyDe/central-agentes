import { Panel } from "@xyflow/react";
import { WorkflowIcon } from "lucide-react";

export function CanvasHeader() {
  return (
    <Panel position="top-left" className="!m-4">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-popover py-2 pr-4 pl-2.5 shadow-sm">
        <div className="flex size-9 items-center justify-center rounded-xl bg-muted">
          <WorkflowIcon className="size-4.5 text-foreground" />
        </div>
        <div>
          <h1 className="text-sm leading-tight font-semibold tracking-tight text-foreground">
            Automações
          </h1>
          <p className="text-xs text-muted-foreground">
            Rascunho local, nada é salvo ainda
          </p>
        </div>
      </div>
    </Panel>
  );
}
