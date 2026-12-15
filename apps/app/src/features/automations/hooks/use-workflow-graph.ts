import type { Agent } from "@central-agentes/contracts";
import {
  addEdge,
  type Connection,
  type OnConnect,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type XYPosition,
} from "@xyflow/react";
import { type RefObject, useCallback } from "react";
import { NODE_WIDTH } from "../components/nodes/node-frame";
import type { StepKind, WorkflowEdge, WorkflowNode } from "../types";

// Altura média de um cartão, só para centralizar o nó novo no meio da tela.
const NODE_HALF_HEIGHT = 56;
const STAGGER = 32;

function newNodeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

// Estado do desenho (nós e conexões), só em memória.
export function useWorkflowGraph(containerRef: RefObject<HTMLElement | null>) {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const { screenToFlowPosition } = useReactFlow();

  // Centro visível do canvas; desloca em diagonal se já houver um nó ali.
  const nextPosition = useCallback((): XYPosition => {
    const rect = containerRef.current?.getBoundingClientRect();
    const center = screenToFlowPosition({
      x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    });
    const origin = {
      x: center.x - NODE_WIDTH / 2,
      y: center.y - NODE_HALF_HEIGHT,
    };

    let position = origin;
    let step = 0;
    while (
      nodes.some(
        (node) =>
          Math.abs(node.position.x - position.x) < STAGGER / 2 &&
          Math.abs(node.position.y - position.y) < STAGGER / 2,
      )
    ) {
      step += 1;
      position = { x: origin.x + step * STAGGER, y: origin.y + step * STAGGER };
    }
    return position;
  }, [containerRef, nodes, screenToFlowPosition]);

  const addAgent = useCallback(
    (agent: Agent) => {
      const node: WorkflowNode = {
        id: newNodeId("agent"),
        type: "agent",
        position: nextPosition(),
        data: { agent },
      };
      setNodes((current) => [
        ...current.map((n) => ({ ...n, selected: false })),
        { ...node, selected: true },
      ]);
    },
    [nextPosition, setNodes],
  );

  const addStep = useCallback(
    (kind: StepKind) => {
      const node: WorkflowNode = {
        id: newNodeId(kind),
        type: "step",
        position: nextPosition(),
        data: { kind },
      };
      setNodes((current) => [
        ...current.map((n) => ({ ...n, selected: false })),
        { ...node, selected: true },
      ]);
    },
    [nextPosition, setNodes],
  );

  const onConnect: OnConnect = useCallback(
    (connection) => setEdges((current) => addEdge(connection, current)),
    [setEdges],
  );

  // Um nó não pode se ligar a ele mesmo.
  const isValidConnection = useCallback(
    (connection: Connection | WorkflowEdge) =>
      connection.source !== connection.target,
    [],
  );

  return {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    isValidConnection,
    addAgent,
    addStep,
  };
}
