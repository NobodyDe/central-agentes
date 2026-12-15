import {
  CirclePlayIcon,
  type LucideIcon,
  WrenchIcon,
  ZapIcon,
} from "lucide-react";
import type { StepKind } from "./types";

export type StepKindMeta = {
  label: string;
  description: string;
  icon: LucideIcon;
  hasInput: boolean;
  hasOutput: boolean;
};

export const STEP_KINDS: Record<StepKind, StepKindMeta> = {
  trigger: {
    label: "Gatilho",
    description: "Inicia o fluxo quando algo acontece.",
    icon: ZapIcon,
    hasInput: false,
    hasOutput: true,
  },
  action: {
    label: "Ação",
    description: "Executa uma tarefa depois de um agente.",
    icon: CirclePlayIcon,
    hasInput: true,
    hasOutput: true,
  },
  tool: {
    label: "Ferramenta",
    description: "Liga o agente a um serviço externo.",
    icon: WrenchIcon,
    hasInput: true,
    hasOutput: true,
  },
};

export const STEP_KIND_ORDER: readonly StepKind[] = [
  "trigger",
  "action",
  "tool",
];
