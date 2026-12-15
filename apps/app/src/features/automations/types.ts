import type { Agent } from "@central-agentes/contracts";
import type { Edge, Node } from "@xyflow/react";

// Tipos de etapa que ainda não têm lógica: só ocupam lugar no desenho do fluxo.
export type StepKind = "trigger" | "action" | "tool";

export type AgentNodeData = { agent: Agent };
export type StepNodeData = { kind: StepKind };

export type AgentFlowNode = Node<AgentNodeData, "agent">;
export type StepFlowNode = Node<StepNodeData, "step">;

export type WorkflowNode = AgentFlowNode | StepFlowNode;
export type WorkflowEdge = Edge;

// "select" seleciona e move nós; "hand" arrasta o canvas inteiro.
export type CanvasMode = "select" | "hand";
