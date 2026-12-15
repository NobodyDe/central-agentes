import {
  AGENT_DEPARTMENT_LABELS,
  type Agent,
} from "@central-agentes/contracts";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgents } from "../../agents/agents-api";
import { STEP_KIND_ORDER, STEP_KINDS } from "../step-kinds";
import type { StepKind } from "../types";
import { AgentPickerItem } from "./agent-picker-item";
import { StepPickerItem } from "./step-picker-item";

type AddNodePopoverProps = {
  onAddAgent: (agent: Agent) => void;
  onAddStep: (kind: StepKind) => void;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
      {children}
    </h3>
  );
}

export function AddNodePopover({ onAddAgent, onAddStep }: AddNodePopoverProps) {
  const agents = useAgents();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const normalizedQuery = normalizeText(query.trim());

  const filteredAgents = useMemo(() => {
    const all = agents.data ?? [];
    if (!normalizedQuery) return all;
    return all.filter((agent) =>
      normalizeText(
        [
          agent.name,
          agent.description ?? "",
          agent.department ? AGENT_DEPARTMENT_LABELS[agent.department] : "",
        ].join(" "),
      ).includes(normalizedQuery),
    );
  }, [agents.data, normalizedQuery]);

  const filteredSteps = useMemo(
    () =>
      STEP_KIND_ORDER.filter(
        (kind) =>
          !normalizedQuery ||
          normalizeText(STEP_KINDS[kind].label).includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }

  function pickAgent(agent: Agent) {
    onAddAgent(agent);
    handleOpenChange(false);
  }

  function pickStep(kind: StepKind) {
    onAddStep(kind);
    handleOpenChange(false);
  }

  const nothingFound =
    !agents.isPending &&
    !agents.isError &&
    filteredAgents.length === 0 &&
    filteredSteps.length === 0;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" className="h-9 rounded-xl px-3 sm:px-3.5">
          <PlusIcon className="size-4" />
          <span className="max-sm:sr-only">Adicionar nó</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent side="top" align="end" className="w-80 p-0">
        <div className="relative border-b border-border p-2">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar agente ou etapa..."
            aria-label="Buscar agente ou etapa"
            className="h-9 border-transparent bg-transparent pl-8 dark:bg-transparent"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {(agents.isPending || filteredAgents.length > 0) && (
            <section aria-label="Agentes">
              <SectionTitle>Agentes</SectionTitle>
              {agents.isPending ? (
                <div className="space-y-1 px-2 pb-1">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : (
                filteredAgents.map((agent) => (
                  <AgentPickerItem
                    key={agent.id}
                    agent={agent}
                    onSelect={pickAgent}
                  />
                ))
              )}
            </section>
          )}

          {agents.isError && (
            <p role="alert" className="px-2 py-3 text-sm text-destructive">
              Não foi possível carregar os agentes.
            </p>
          )}

          {!agents.isPending &&
            !agents.isError &&
            (agents.data ?? []).length === 0 &&
            !normalizedQuery && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                Nenhum agente cadastrado. Crie um no Menu Principal para usar
                aqui.
              </p>
            )}

          {filteredSteps.length > 0 && (
            <section aria-label="Etapas do fluxo">
              <SectionTitle>Etapas</SectionTitle>
              {filteredSteps.map((kind) => (
                <StepPickerItem key={kind} kind={kind} onSelect={pickStep} />
              ))}
            </section>
          )}

          {nothingFound && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Nada encontrado para "{query.trim()}".
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
