import type { ModelOption, ProviderId } from "@central-agentes/contracts";
import { cn } from "cn";
import {
  ChevronDownIcon,
  ChevronsUpDownIcon,
  CpuIcon,
  PlusIcon,
  SparklesIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { modelLabelFor, useModels } from "@/features/agents/agents-api";

type ModelSelectorProps = {
  modelId: string;
  streaming: boolean;
  saving: boolean;
  onChange: (modelId: string) => void;
  variant?: "pill" | "row";
};

const PROVIDER_META: Record<ProviderId, { name: string }> = {
  openrouter: { name: "OpenRouter" },
  groq: { name: "Groq" },
  google: { name: "Google" },
};

function ProviderIcon({
  provider,
  className,
}: {
  provider: ProviderId | undefined;
  className?: string;
}) {
  switch (provider) {
    case "google":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
        </svg>
      );
    case "openrouter":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <circle cx="5" cy="12" r="2.25" />
          <circle cx="19" cy="6" r="2.25" />
          <circle cx="19" cy="18" r="2.25" />
          <path d="M7.25 11.2 16.75 6.8" />
          <path d="M7.25 12.8 16.75 17.2" />
        </svg>
      );
    case "groq":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5h-6.5" />
          <path d="M20.5 12v4.5a4 4 0 0 1-4 4" />
        </svg>
      );
    default:
      return <SparklesIcon className={className} aria-hidden="true" />;
  }
}

function shortModelName(label: string): string {
  return label.split(" (")[0];
}

function ModelRow({
  model,
  selected,
  onSelect,
}: {
  model: ModelOption;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const badgeText = !model.available
    ? "Indisponível"
    : model.free
      ? "Grátis"
      : "Pago";

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={!model.available}
      onClick={() => onSelect(model.id)}
      className={cn(
        "group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors",
        model.available
          ? "cursor-pointer hover:bg-accent/70"
          : "cursor-not-allowed opacity-50",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
          selected
            ? "border-foreground bg-foreground"
            : "border-muted-foreground/45 group-hover:border-muted-foreground/80",
        )}
      >
        {selected && <span className="size-1.5 rounded-full bg-popover" />}
      </span>

      <span className="min-w-0 truncate text-sm font-medium text-foreground">
        {shortModelName(model.label)}
      </span>

      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-normal text-muted-foreground dark:bg-white/[0.07]">
        {badgeText}
      </span>
    </button>
  );
}

export function ModelSelector({
  modelId,
  streaming,
  saving,
  onChange,
  variant = "pill",
}: ModelSelectorProps) {
  const { data: models = [], isPending, isError } = useModels();
  const [open, setOpen] = useState(false);
  const [activeProvider, setActiveProvider] = useState<ProviderId | null>(null);
  const [search, setSearch] = useState("");
  const [showPrevious, setShowPrevious] = useState(false);

  const providers = useMemo(
    () => [...new Set(models.map((model) => model.provider))],
    [models],
  );

  const selectedModel = useMemo(
    () => models.find((model) => model.id === modelId),
    [models, modelId],
  );

  const currentProvider: ProviderId | undefined =
    activeProvider && providers.includes(activeProvider)
      ? activeProvider
      : (selectedModel?.provider ?? providers[0]);

  const providerModels = useMemo(
    () => models.filter((model) => model.provider === currentProvider),
    [models, currentProvider],
  );

  const availableCount = useMemo(
    () => providerModels.filter((model) => model.available).length,
    [providerModels],
  );

  const query = search.trim().toLowerCase();

  const filteredAvailable = useMemo(
    () =>
      providerModels.filter(
        (model) =>
          model.available &&
          (!query ||
            model.label.toLowerCase().includes(query) ||
            model.id.toLowerCase().includes(query)),
      ),
    [providerModels, query],
  );

  const filteredUnavailable = useMemo(
    () =>
      providerModels.filter(
        (model) =>
          !model.available &&
          (!query ||
            model.label.toLowerCase().includes(query) ||
            model.id.toLowerCase().includes(query)),
      ),
    [providerModels, query],
  );

  const label = isPending ? "Carregando…" : modelLabelFor(models, modelId);
  const disabled = streaming || saving || !models.length;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setActiveProvider(selectedModel?.provider ?? providers[0] ?? null);
      setSearch("");
      setShowPrevious(false);
    }
  }

  function handleProviderChange(provider: ProviderId) {
    setActiveProvider(provider);
    setSearch("");
    setShowPrevious(false);
  }

  function handleSelectModel(nextModelId: string) {
    if (nextModelId !== modelId) {
      onChange(nextModelId);
    }
    setOpen(false);
  }

  const providerTitle = currentProvider
    ? PROVIDER_META[currentProvider].name
    : "Modelos";

  const selectedProviderName = selectedModel
    ? PROVIDER_META[selectedModel.provider].name
    : null;
  const rowValueLabel = saving
    ? "Salvando…"
    : isError
      ? "Erro ao listar modelos"
      : isPending
        ? "Carregando…"
        : selectedModel && selectedProviderName
          ? `${selectedProviderName} / ${shortModelName(selectedModel.label)} · Alto`
          : label;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {variant === "row" ? (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Modelo do agente: ${label}`}
            title={label}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex shrink-0 items-center gap-2.5 text-sm font-medium text-foreground">
              <CpuIcon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>Modelo</span>
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <ProviderIcon
                provider={selectedModel?.provider}
                className="size-3.5 shrink-0 text-foreground/80"
              />
              <span className="truncate">{rowValueLabel}</span>
              <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Modelo do agente: ${label}`}
            title={label}
            className="inline-flex h-8.5 min-w-0 max-w-56 cursor-pointer items-center gap-2 rounded-full border border-border bg-secondary/70 px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-[#1e1e1e] dark:hover:bg-[#262626]"
          >
            <ProviderIcon
              provider={selectedModel?.provider}
              className="size-3.5 shrink-0 text-foreground/85"
            />
            <span className="truncate">
              {saving
                ? "Salvando…"
                : isError
                  ? "Erro ao listar modelos"
                  : label}
            </span>
            <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(22.5rem,95vw)] overflow-hidden rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl"
      >
        <div className="flex">
          {/* Left provider rail */}
          <div
            role="tablist"
            aria-label="Provedores de modelos"
            aria-orientation="vertical"
            className="flex w-13 shrink-0 flex-col items-center gap-1.5 border-r border-border p-2"
          >
            {providers.map((provider) => {
              const isActive = provider === currentProvider;
              const name = PROVIDER_META[provider].name;

              return (
                <button
                  key={provider}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={name}
                  title={name}
                  onClick={() => handleProviderChange(provider)}
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center rounded-xl border transition-colors",
                    isActive
                      ? "border-border bg-accent text-foreground shadow-xs dark:border-white/15 dark:bg-white/[0.08]"
                      : "border-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                  )}
                >
                  <ProviderIcon provider={provider} className="size-4.5" />
                </button>
              );
            })}

            <button
              type="button"
              disabled
              aria-label="Adicionar provedor (em breve)"
              title="Em breve"
              className="flex size-9 cursor-not-allowed items-center justify-center rounded-xl text-muted-foreground/50"
            >
              <PlusIcon className="size-4.5" />
            </button>
          </div>

          {/* Right content pane */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex flex-col gap-3 p-3.5">
              {/* Provider header */}
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold leading-tight text-foreground">
                  {providerTitle}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {availableCount} {availableCount === 1 ? "modelo" : "modelos"}
                </p>
              </div>

              {/* Search input */}
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar modelos"
                aria-label="Pesquisar modelos"
                className="h-9 w-full rounded-lg border border-transparent bg-muted/70 px-3 text-sm text-foreground placeholder:text-muted-foreground/80 outline-none transition-colors focus:border-border focus:bg-muted dark:bg-white/[0.06] dark:focus:bg-white/[0.09]"
              />

              {/* Models list */}
              <div
                role="tabpanel"
                aria-label={`Modelos de ${providerTitle}`}
                className="flex max-h-60 flex-col gap-0.5 overflow-y-auto no-scrollbar"
              >
                {filteredAvailable.map((model) => (
                  <ModelRow
                    key={model.id}
                    model={model}
                    selected={model.id === modelId}
                    onSelect={handleSelectModel}
                  />
                ))}

                {filteredAvailable.length === 0 &&
                  filteredUnavailable.length === 0 && (
                    <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                      Nenhum modelo encontrado.
                    </p>
                  )}

                {filteredUnavailable.length > 0 && (
                  <div className="mt-1 flex flex-col gap-0.5">
                    <button
                      type="button"
                      aria-expanded={showPrevious}
                      onClick={() => setShowPrevious((prev) => !prev)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg py-1.5 pr-2 pl-8 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <span>Modelos anteriores</span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground dark:bg-white/[0.07]">
                          {filteredUnavailable.length}
                        </span>
                      </span>
                      <ChevronDownIcon
                        className={cn(
                          "size-4 shrink-0 transition-transform duration-150",
                          showPrevious && "rotate-180",
                        )}
                      />
                    </button>

                    {showPrevious &&
                      filteredUnavailable.map((model) => (
                        <ModelRow
                          key={model.id}
                          model={model}
                          selected={model.id === modelId}
                          onSelect={handleSelectModel}
                        />
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Effort footer placeholder */}
            <div className="flex items-center justify-between gap-2 border-t border-border px-3.5 py-2.5">
              <span className="text-sm text-muted-foreground">Esforço</span>
              <button
                type="button"
                disabled
                title="Em breve"
                aria-label="Esforço: Alto (em breve)"
                className="inline-flex min-w-28 cursor-not-allowed items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/60 px-3 py-1.5 text-sm font-medium text-foreground/70 opacity-75 dark:bg-white/[0.06]"
              >
                <span>Alto</span>
                <ChevronsUpDownIcon className="size-3.5 text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
