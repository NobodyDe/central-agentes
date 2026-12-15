import type { Agent } from "@central-agentes/contracts";
import { Panel, useReactFlow, useViewport } from "@xyflow/react";
import { cn } from "cn";
import {
  HandIcon,
  type LucideIcon,
  MaximizeIcon,
  MinusIcon,
  MousePointer2Icon,
  PlusIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CanvasMode, StepKind } from "../types";
import { AddNodePopover } from "./add-node-popover";

type ToolbarButtonProps = {
  label: string;
  shortcut?: string;
  icon: LucideIcon;
  pressed?: boolean;
  onClick: () => void;
};

function ToolbarButton({
  label,
  shortcut,
  icon: Icon,
  pressed,
  onClick,
}: ToolbarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn(
            "rounded-lg",
            pressed && "bg-muted text-foreground dark:bg-muted",
          )}
        >
          <Icon className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">
        {label}
        {shortcut && <span className="text-background/60">{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

type CanvasToolbarProps = {
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  onAddAgent: (agent: Agent) => void;
  onAddStep: (kind: StepKind) => void;
};

export function CanvasToolbar({
  mode,
  onModeChange,
  onAddAgent,
  onAddStep,
}: CanvasToolbarProps) {
  const { zoomIn, zoomOut, zoomTo, fitView } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <Panel position="bottom-center" className="!mb-5 max-w-[calc(100%-1rem)]">
      <div
        role="toolbar"
        aria-label="Ferramentas do canvas"
        className="flex items-center gap-1 rounded-2xl border border-border bg-popover p-1.5 shadow-lg"
      >
        <ToolbarButton
          label="Selecionar"
          shortcut="V"
          icon={MousePointer2Icon}
          pressed={mode === "select"}
          onClick={() => onModeChange("select")}
        />
        <ToolbarButton
          label="Mover o canvas"
          shortcut="H"
          icon={HandIcon}
          pressed={mode === "hand"}
          onClick={() => onModeChange("hand")}
        />

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Diminuir zoom"
          icon={MinusIcon}
          onClick={() => zoomOut({ duration: 150 })}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              aria-label="Voltar o zoom para 100%"
              onClick={() => zoomTo(1, { duration: 150 })}
              className="w-12 rounded-lg px-0 tabular-nums max-sm:hidden"
            >
              {Math.round(zoom * 100)}%
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Zoom 100%</TooltipContent>
        </Tooltip>
        <ToolbarButton
          label="Aumentar zoom"
          icon={PlusIcon}
          onClick={() => zoomIn({ duration: 150 })}
        />
        <ToolbarButton
          label="Enquadrar tudo"
          icon={MaximizeIcon}
          onClick={() => fitView({ duration: 250, padding: 0.3, maxZoom: 1 })}
        />

        <Separator orientation="vertical" className="mx-1 h-5" />

        <AddNodePopover onAddAgent={onAddAgent} onAddStep={onAddStep} />
      </div>
    </Panel>
  );
}
