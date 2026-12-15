import { useReactFlow } from "@xyflow/react";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { NodeHandle } from "./node-handle";

type NodeFrameProps = {
  id: string;
  // Tipo do nó (Agente, Gatilho...), escrito acima do cartão para ler o fluxo de relance.
  kindLabel: string;
  selected: boolean;
  hasInput?: boolean;
  hasOutput?: boolean;
  children: ReactNode;
};

export const NODE_WIDTH = 264;

export function NodeFrame({
  id,
  kindLabel,
  selected,
  hasInput = true,
  hasOutput = true,
  children,
}: NodeFrameProps) {
  const { deleteElements } = useReactFlow();

  return (
    <div
      style={{ width: NODE_WIDTH }}
      className="group relative motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200"
    >
      <span className="absolute -top-5 left-1 text-xs font-medium text-muted-foreground">
        {kindLabel}
      </span>

      <div
        className={cn(
          "rounded-2xl border bg-card text-card-foreground shadow-xs transition-[border-color,box-shadow]",
          selected
            ? "border-foreground/50 shadow-md ring-3 ring-ring/30"
            : "border-border group-hover:border-foreground/25",
        )}
      >
        {children}
      </div>

      <button
        type="button"
        aria-label={`Remover ${kindLabel.toLowerCase()} do fluxo`}
        onClick={() => deleteElements({ nodes: [{ id }] })}
        className={cn(
          "nodrag nopan absolute -top-2.5 -right-2.5 flex size-6 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm transition-opacity outline-none hover:text-foreground focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50",
          selected
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100",
        )}
      >
        <XIcon className="size-3.5" />
      </button>

      {hasInput && <NodeHandle type="target" />}
      {hasOutput && <NodeHandle type="source" />}
    </div>
  );
}
