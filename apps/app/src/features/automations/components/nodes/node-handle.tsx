import { Handle, type HandleType, Position } from "@xyflow/react";
import { cn } from "cn";

type NodeHandleProps = {
  type: HandleType;
};

// Entrada à esquerda, saída à direita: o fluxo sempre lê da esquerda para a direita.
export function NodeHandle({ type }: NodeHandleProps) {
  return (
    <Handle
      type={type}
      position={type === "target" ? Position.Left : Position.Right}
      className={cn(
        "!size-3 !rounded-full !border-2 !border-muted-foreground/70 !bg-card transition-transform",
        "hover:!scale-125 hover:!border-foreground",
        "data-[connectionindicator=true]:cursor-crosshair",
        "[&.connectingto]:!border-foreground [&.connectingto]:!bg-foreground",
        "[&.valid]:!border-foreground [&.valid]:!bg-foreground",
      )}
    />
  );
}
