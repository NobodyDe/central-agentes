import {
  AGENT_DEPARTMENT_LABELS,
  AGENT_DEPARTMENTS,
  type Agent,
  type AgentDepartment,
  agentDepartmentSchema,
} from "@central-agentes/contracts";
import { cn } from "cn";
import {
  BotIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { modelLabelFor, useAgents, useModels } from "../agents/agents-api";
import { AgentCard } from "../agents/components/agent-card";
import { AgentFormSheet } from "../agents/components/agent-form-sheet";
import { FeaturedAgentCard } from "../agents/components/featured-agent-card";
import { useStartChat } from "../chat/chat-api";

type DepartmentFilter = "all" | AgentDepartment;

type DepartmentGroup = {
  key: AgentDepartment | "unassigned";
  label: string;
  agents: Agent[];
};

const MAX_FEATURED = 4;
const PREVIEW_PER_SECTION = 4;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function parseDepartmentParam(raw: string | null): DepartmentFilter {
  if (!raw) return "all";
  const parsed = agentDepartmentSchema.safeParse(raw);
  return parsed.success ? parsed.data : "all";
}

type DepartmentFilterBarProps = {
  selectedDepartment: DepartmentFilter;
  onSelect: (next: DepartmentFilter) => void;
};

function DepartmentFilterBar({
  selectedDepartment,
  onSelect,
}: DepartmentFilterBarProps) {
  const scrollRef = useRef<HTMLElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let active = true;
    updateScrollEdges();
    const observer = new ResizeObserver(updateScrollEdges);
    observer.observe(el);
    document.fonts?.ready.then(() => {
      if (active) updateScrollEdges();
    });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [updateScrollEdges]);

  useEffect(() => {
    function handleMouseMove(event: MouseEvent) {
      const state = dragStateRef.current;
      const el = scrollRef.current;
      if (!state.active || !el) return;

      const deltaX = event.clientX - state.startX;
      if (!state.moved && Math.abs(deltaX) > 4) {
        state.moved = true;
        setIsDragging(true);
      }
      if (state.moved) {
        el.scrollLeft = state.startScrollLeft - deltaX;
      }
    }

    function handleMouseUp() {
      const state = dragStateRef.current;
      if (!state.active) return;
      if (state.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      state.active = false;
      state.moved = false;
      setIsDragging(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  function handleMouseDown(event: ReactMouseEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  }

  function handleClickCapture(event: ReactMouseEvent<HTMLElement>) {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = false;
  }

  function scrollByDirection(direction: -1 | 1) {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.55));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <div className="relative min-w-0 flex-1">
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background via-background/85 to-transparent transition-opacity duration-200",
          canScrollLeft ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background via-background/85 to-transparent transition-opacity duration-200",
          canScrollRight ? "opacity-100" : "opacity-0",
        )}
      />

      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label="Rolar categorias para a esquerda"
          className="absolute top-1/2 left-0 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-border/80 bg-background/95 text-muted-foreground shadow-sm backdrop-blur-xs transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      )}

      <nav
        ref={scrollRef}
        aria-label="Filtrar por diretoria"
        onScroll={updateScrollEdges}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        className={cn(
          "flex items-center gap-1.5 overflow-x-auto select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        <button
          type="button"
          onClick={() => onSelect("all")}
          aria-pressed={selectedDepartment === "all"}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
            selectedDepartment === "all"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          Todos
        </button>

        {AGENT_DEPARTMENTS.map((dept) => {
          const active = selectedDepartment === dept;
          return (
            <button
              key={dept}
              type="button"
              onClick={() => onSelect(dept)}
              aria-pressed={active}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {AGENT_DEPARTMENT_LABELS[dept]}
            </button>
          );
        })}
      </nav>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label="Rolar categorias para a direita"
          className="absolute top-1/2 right-0 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-border/80 bg-background/95 text-muted-foreground shadow-sm backdrop-blur-xs transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronRightIcon className="size-4" />
        </button>
      )}
    </div>
  );
}

export function MenuAgentsPage() {
  const agents = useAgents();
  const models = useModels();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | undefined>();
  const [chatError, setChatError] = useState<string | null>(null);
  const { startChat, isPending: chatPending } = useStartChat();

  const selectedDepartment = parseDepartmentParam(
    searchParams.get("diretoria"),
  );
  const searchQuery = searchParams.get("q") ?? "";

  function setDepartmentFilter(next: DepartmentFilter) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === "all") {
          params.delete("diretoria");
        } else {
          params.set("diretoria", next);
        }
        return params;
      },
      { replace: true },
    );
  }

  function setSearchQuery(next: string) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next.trim() === "") {
          params.delete("q");
        } else {
          params.set("q", next);
        }
        return params;
      },
      { replace: true },
    );
  }

  function clearFilters() {
    setSearchParams({}, { replace: true });
  }

  async function openChat(agent: Agent) {
    setChatError(null);
    try {
      await startChat(agent.id);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Não foi possível criar a conversa.",
      );
    }
  }

  function openNew() {
    setEditing(undefined);
    setSheetOpen(true);
  }

  function openEdit(agent: Agent) {
    setEditing(agent);
    setSheetOpen(true);
  }

  const allAgents = agents.data ?? [];
  const hasActiveSearch = searchQuery.trim().length > 0;
  const isFilteredView = selectedDepartment !== "all" || hasActiveSearch;

  const filteredAgents = useMemo(() => {
    const query = normalizeText(searchQuery.trim());
    return allAgents.filter((agent) => {
      if (
        selectedDepartment !== "all" &&
        agent.department !== selectedDepartment
      ) {
        return false;
      }
      if (!query) return true;
      const haystack = normalizeText(
        [
          agent.name,
          agent.description ?? "",
          agent.department ? AGENT_DEPARTMENT_LABELS[agent.department] : "",
        ].join(" "),
      );
      return haystack.includes(query);
    });
  }, [allAgents, selectedDepartment, searchQuery]);

  const mostUsedAgents = useMemo(() => {
    return [...allAgents]
      .sort((a, b) => {
        if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .slice(0, MAX_FEATURED);
  }, [allAgents]);

  const departmentGroups = useMemo<DepartmentGroup[]>(() => {
    const groups: DepartmentGroup[] = [];
    for (const dept of AGENT_DEPARTMENTS) {
      const items = allAgents.filter((agent) => agent.department === dept);
      if (items.length > 0) {
        groups.push({
          key: dept,
          label: AGENT_DEPARTMENT_LABELS[dept],
          agents: items,
        });
      }
    }
    const unassigned = allAgents.filter((agent) => agent.department === null);
    if (unassigned.length > 0) {
      groups.push({
        key: "unassigned",
        label: "Sem diretoria",
        agents: unassigned,
      });
    }
    return groups;
  }, [allAgents]);

  const totalCount = allAgents.length;
  const subtitle =
    totalCount === 0
      ? "Crie e organize agentes especializados por diretoria."
      : `${totalCount} ${totalCount === 1 ? "agente disponível" : "agentes disponíveis"} para a sua equipe.`;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/80 bg-card shadow-xs">
            <BotIcon className="size-6 text-foreground" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Central de Agentes
            </h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>

        <Button
          type="button"
          onClick={openNew}
          className="self-start rounded-full px-4 sm:self-auto"
        >
          <PlusIcon className="size-4" />
          Novo agente
        </Button>
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <DepartmentFilterBar
          selectedDepartment={selectedDepartment}
          onSelect={setDepartmentFilter}
        />

        <div className="relative w-full shrink-0 lg:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar agentes..."
            aria-label="Buscar agentes"
            className="h-9 rounded-full bg-card pr-8 pl-9 text-sm"
          />
          {hasActiveSearch && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {agents.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os agentes.
        </p>
      )}
      {chatError && (
        <p role="alert" className="text-sm text-destructive">
          {chatError}
        </p>
      )}

      {agents.isPending && (
        <div className="space-y-8">
          <div className="space-y-4">
            <Skeleton className="h-6 w-40" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {["s1", "s2", "s3", "s4"].map((key) => (
                <Skeleton key={key} className="h-52 rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <Skeleton className="h-6 w-36" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {["l1", "l2", "l3", "l4"].map((key) => (
                <Skeleton key={key} className="h-24 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      )}

      {!agents.isPending && !agents.isError && totalCount === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted">
            <BotIcon className="size-6 text-muted-foreground" />
          </div>
          <h2 className="text-base font-semibold">Nenhum agente cadastrado</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Crie o primeiro agente com foto, descrição e diretoria para começar
            a montar sua central.
          </p>
          <Button
            type="button"
            onClick={openNew}
            className="mt-5 rounded-full px-5"
          >
            <PlusIcon className="size-4" />
            Criar primeiro agente
          </Button>
        </div>
      )}

      {!agents.isPending && totalCount > 0 && !isFilteredView && (
        <div className="space-y-10">
          {mostUsedAgents.length > 0 && (
            <section aria-labelledby="most-used-heading" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2
                  id="most-used-heading"
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  Mais usados 🔥
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {mostUsedAgents.map((agent) => (
                  <FeaturedAgentCard
                    key={agent.id}
                    agent={agent}
                    onEdit={() => openEdit(agent)}
                    onChat={() => openChat(agent)}
                    chatDisabled={chatPending}
                  />
                ))}
              </div>
            </section>
          )}

          {departmentGroups.map((group) => {
            const visibleAgents =
              group.key === "unassigned"
                ? group.agents
                : group.agents.slice(0, PREVIEW_PER_SECTION);

            return (
              <section
                key={group.key}
                aria-labelledby={`dept-${group.key}`}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id={`dept-${group.key}`}
                    className="flex items-baseline gap-2 text-base font-semibold tracking-tight text-foreground"
                  >
                    <span>{group.label}</span>
                    <span className="text-sm font-normal text-muted-foreground">
                      {group.agents.length}
                    </span>
                  </h2>

                  {group.key !== "unassigned" && (
                    <button
                      type="button"
                      onClick={() =>
                        setDepartmentFilter(group.key as AgentDepartment)
                      }
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Ver todos
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  {visibleAgents.map((agent) => (
                    <AgentCard
                      key={agent.id}
                      agent={agent}
                      modelLabel={modelLabelFor(models.data, agent.modelId)}
                      onEdit={() => openEdit(agent)}
                      onChat={() => openChat(agent)}
                      chatDisabled={chatPending}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {!agents.isPending && totalCount > 0 && isFilteredView && (
        <section aria-labelledby="filtered-heading" className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="filtered-heading"
              className="flex items-baseline gap-2 text-base font-semibold tracking-tight text-foreground"
            >
              <span>
                {selectedDepartment !== "all"
                  ? AGENT_DEPARTMENT_LABELS[selectedDepartment]
                  : `Resultados para "${searchQuery.trim()}"`}
              </span>
              <span className="text-sm font-normal text-muted-foreground">
                {filteredAgents.length}
              </span>
            </h2>

            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Limpar filtros
            </button>
          </div>

          {filteredAgents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-14 text-center">
              <p className="text-sm font-medium text-foreground">
                Nenhum agente encontrado com os filtros atuais.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tente buscar por outro termo ou trocar a diretoria selecionada.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={clearFilters}
                className="mt-4 rounded-full px-4"
              >
                Ver todos os agentes
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
              {filteredAgents.map((agent) => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  modelLabel={modelLabelFor(models.data, agent.modelId)}
                  showDepartment={selectedDepartment === "all"}
                  onEdit={() => openEdit(agent)}
                  onChat={() => openChat(agent)}
                  chatDisabled={chatPending}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <AgentFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        agent={editing}
      />
    </section>
  );
}
