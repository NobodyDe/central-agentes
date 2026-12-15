import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  MarkerType,
  type NodeTypes,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useWorkflowGraph } from "../hooks/use-workflow-graph";
import type { CanvasMode, WorkflowEdge } from "../types";
import { CanvasEmptyState } from "./canvas-empty-state";
import { CanvasHeader } from "./canvas-header";
import { CanvasToolbar } from "./canvas-toolbar";
import { AgentNode } from "./nodes/agent-node";
import { StepNode } from "./nodes/step-node";
import "@xyflow/react/dist/base.css";

// Definido fora do componente para o React Flow não recriar os tipos a cada render.
const NODE_TYPES: NodeTypes = {
  agent: AgentNode,
  step: StepNode,
};

const DEFAULT_EDGE_OPTIONS: Partial<WorkflowEdge> = {
  type: "default",
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 16,
    height: 16,
    color: "var(--muted-foreground)",
  },
};

// Traço das conexões com os tokens do tema; a conexão selecionada fica em destaque.
const CANVAS_CLASSES = [
  "[&_.react-flow__edge-path]:stroke-muted-foreground/70",
  "[&_.react-flow__edge-path]:stroke-[1.5]",
  "[&_.react-flow__edge.selected_.react-flow__edge-path]:stroke-foreground",
  "[&_.react-flow__connection-path]:stroke-foreground/60",
  "[&_.react-flow__connection-path]:stroke-[1.5]",
  "[&_.react-flow__selection]:rounded-xl",
  "[&_.react-flow__selection]:border",
  "[&_.react-flow__selection]:border-foreground/30",
  "[&_.react-flow__selection]:bg-foreground/5",
  "[&_.react-flow__attribution]:bg-transparent",
  "[&_.react-flow__attribution]:text-muted-foreground/60",
].join(" ");

// O React Flow escolhe o fundo pelo tema do sistema; aqui ele segue o tema do app.
const CANVAS_STYLE = {
  "--xy-background-color": "var(--background)",
  "--xy-attribution-background-color": "transparent",
} as CSSProperties;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function CanvasSurface() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<CanvasMode>("select");
  const graph = useWorkflowGraph(containerRef);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "v") setMode("select");
      if (key === "h") setMode("hand");
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const selecting = mode === "select";

  return (
    <div ref={containerRef} className="relative size-full">
      <ReactFlow
        nodes={graph.nodes}
        edges={graph.edges}
        nodeTypes={NODE_TYPES}
        onNodesChange={graph.onNodesChange}
        onEdgesChange={graph.onEdgesChange}
        onConnect={graph.onConnect}
        isValidConnection={graph.isValidConnection}
        defaultEdgeOptions={DEFAULT_EDGE_OPTIONS}
        connectionLineType={ConnectionLineType.Bezier}
        selectionOnDrag={selecting}
        panOnDrag={selecting ? [1, 2] : true}
        panActivationKeyCode="Space"
        minZoom={0.2}
        maxZoom={2}
        deleteKeyCode={["Backspace", "Delete"]}
        className={CANVAS_CLASSES}
        style={CANVAS_STYLE}
        aria-label="Canvas do fluxo de automação"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.4}
          color="color-mix(in oklch, var(--muted-foreground) 35%, transparent)"
        />
        <CanvasHeader />
        <CanvasToolbar
          mode={mode}
          onModeChange={setMode}
          onAddAgent={graph.addAgent}
          onAddStep={graph.addStep}
        />
      </ReactFlow>

      {graph.nodes.length === 0 && <CanvasEmptyState />}
    </div>
  );
}

export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasSurface />
    </ReactFlowProvider>
  );
}
