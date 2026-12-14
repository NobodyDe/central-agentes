import {
  ChevronDownIcon,
  PanelLeftIcon,
  SparklesIcon,
  SquarePenIcon,
} from "lucide-react";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";

type ChatHeaderProps = {
  agentName: string;
  agentAvatarUrl: string | null;
  modelLabel: string;
};

export function ChatHeader({
  agentName,
  agentAvatarUrl,
  modelLabel,
}: ChatHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr]">
      <div className="hidden sm:block" aria-hidden="true" />

      <div className="flex min-w-0 justify-start sm:justify-center">
        <button
          type="button"
          aria-label={`Agente ${agentName}`}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-[#1e1e1e] py-1 pr-3 pl-1.5 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-[#262626]"
        >
          <AgentAvatar
            name={agentName}
            avatarUrl={agentAvatarUrl}
            className="size-7 shrink-0"
          />
          <span className="truncate">{agentName}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2">
        <button
          type="button"
          aria-label={`Modelo ${modelLabel || "padrão"} e esforço Auto`}
          className="inline-flex max-w-56 items-center gap-1.5 rounded-full border border-white/10 bg-[#1e1e1e] px-3 py-1.5 text-xs font-medium text-foreground/90 shadow-xs transition-colors hover:bg-[#262626]"
        >
          <SparklesIcon className="size-3.5 shrink-0 text-[#d97757]" />
          <span className="truncate">{modelLabel || "Modelo"}</span>
          <span className="text-muted-foreground" aria-hidden="true">
            ·
          </span>
          <span className="shrink-0 text-muted-foreground">Auto</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
        </button>

        <button
          type="button"
          aria-label="Barra lateral"
          title="Barra lateral"
          className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#1e1e1e] text-muted-foreground shadow-xs transition-colors hover:bg-[#262626] hover:text-foreground"
        >
          <PanelLeftIcon className="size-4" />
        </button>

        <button
          type="button"
          aria-label="Nova sessão"
          title="Nova sessão"
          className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[#262626] hover:text-foreground"
        >
          <SquarePenIcon className="size-4" />
        </button>
      </div>
    </header>
  );
}
