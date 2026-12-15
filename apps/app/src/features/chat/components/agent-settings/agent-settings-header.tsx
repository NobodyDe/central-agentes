import {
  ArrowLeftIcon,
  Maximize2Icon,
  Minimize2Icon,
  PanelRightCloseIcon,
  PlusIcon,
  SettingsIcon,
} from "lucide-react";

type AgentSettingsHeaderProps = {
  tabLabel: string;
  canGoBack: boolean;
  expanded: boolean;
  onBack: () => void;
  onToggleExpand: () => void;
  onClose: () => void;
};

export function AgentSettingsHeader({
  tabLabel,
  canGoBack,
  expanded,
  onBack,
  onToggleExpand,
  onClose,
}: AgentSettingsHeaderProps) {
  return (
    <div className="flex h-11 shrink-0 items-end justify-between border-b border-border bg-muted/40 px-2 pt-1.5 dark:bg-[#111111]">
      <div className="flex min-w-0 items-center gap-1">
        {canGoBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para Configurações"
            className="mb-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5" />
            <span>Configurações</span>
          </button>
        ) : (
          <div className="relative -mb-px flex max-w-44 items-center gap-2 rounded-t-xl border border-b-0 border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground dark:bg-[#181818]">
            <SettingsIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="truncate">{tabLabel}</span>
          </div>
        )}
      </div>

      <div className="mb-1 flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          disabled
          aria-label="Nova aba (em breve)"
          title="Em breve"
          className="inline-flex size-7 cursor-not-allowed items-center justify-center rounded-md text-muted-foreground/45"
        >
          <PlusIcon className="size-4" />
        </button>

        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={expanded ? "Restaurar largura" : "Expandir painel"}
          title={expanded ? "Restaurar largura" : "Expandir painel"}
          className="hidden size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:inline-flex"
        >
          {expanded ? (
            <Minimize2Icon className="size-3.5" />
          ) : (
            <Maximize2Icon className="size-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar configurações do agente"
          title="Fechar painel"
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <PanelRightCloseIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
