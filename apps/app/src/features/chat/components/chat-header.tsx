import type { Agent } from "@central-agentes/contracts";
import { cn } from "cn";
import { ChevronDownIcon, PanelRightIcon, SquarePenIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";

type ChatHeaderProps = {
  agent: Agent;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  children: ReactNode;
};

export function ChatHeader({
  agent,
  settingsOpen,
  onToggleSettings,
  children,
}: ChatHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr]">
      <div className="hidden sm:block" aria-hidden="true" />

      <div className="flex min-w-0 justify-start sm:justify-center">
        <button
          type="button"
          aria-label={`Agente ${agent.name}`}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-secondary/70 py-1 pr-3 pl-1.5 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-accent dark:border-white/10 dark:bg-[#1e1e1e] dark:hover:bg-[#262626]"
        >
          <AgentAvatar
            name={agent.name}
            avatarUrl={agent.avatarUrl}
            className="size-7 shrink-0"
          />
          <span className="truncate">{agent.name}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </div>

      <div className="flex min-w-0 items-center justify-end gap-2">
        {children}

        <button
          type="button"
          onClick={onToggleSettings}
          aria-label="Configurações do agente"
          aria-expanded={settingsOpen}
          title={
            settingsOpen
              ? "Fechar configurações do agente"
              : "Configurações do agente"
          }
          className={cn(
            "inline-flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border shadow-xs transition-colors dark:border-white/10",
            settingsOpen
              ? "bg-accent text-foreground dark:bg-[#2a2a2a]"
              : "bg-secondary/70 text-muted-foreground hover:bg-accent hover:text-foreground dark:bg-[#1e1e1e] dark:hover:bg-[#262626]",
          )}
        >
          <PanelRightIcon className="size-4" />
        </button>

        <button
          type="button"
          aria-label="Nova sessão"
          title="Nova sessão"
          className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground dark:hover:bg-[#262626]"
        >
          <SquarePenIcon className="size-4" />
        </button>
      </div>
    </header>
  );
}
