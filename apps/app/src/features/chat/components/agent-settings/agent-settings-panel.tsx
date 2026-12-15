import type { Agent, UpdateAgentInput } from "@central-agentes/contracts";
import { cn } from "cn";
import { useEffect, useState } from "react";
import { AgentIdentitySection } from "./agent-identity-section";
import { AgentInstructionsView } from "./agent-instructions-view";
import { AgentSettingsHeader } from "./agent-settings-header";
import { AgentSettingsSections } from "./agent-settings-sections";

type SettingsView = "overview" | "instructions";

type AgentSettingsPanelProps = {
  open: boolean;
  agent: Agent;
  conversationFileCount: number;
  streaming: boolean;
  saving: boolean;
  errorMessage?: string | null;
  onUpdateAgent: (input: UpdateAgentInput) => Promise<void> | void;
  onClose: () => void;
};

export function AgentSettingsPanel({
  open,
  agent,
  conversationFileCount,
  streaming,
  saving,
  errorMessage,
  onUpdateAgent,
  onClose,
}: AgentSettingsPanelProps) {
  const [view, setView] = useState<SettingsView>("overview");
  const [expanded, setExpanded] = useState(false);

  // Volta para a visão principal ao fechar o painel.
  useEffect(() => {
    if (!open) {
      setView("overview");
    }
  }, [open]);

  // Permite fechar com Escape quando o painel estiver aberto em overlay.
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (view !== "overview") {
          setView("overview");
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, view, onClose]);

  if (!open) return null;

  async function handleSaveInstructions(instructions: string) {
    try {
      await onUpdateAgent({ instructions });
      setView("overview");
    } catch {
      // Erro já tratado e exibido pelo banner superior do painel.
    }
  }

  function handleUpdateField(input: UpdateAgentInput) {
    void Promise.resolve(onUpdateAgent(input)).catch(() => undefined);
  }

  return (
    <>
      {/* Backdrop em telas menores */}
      <button
        type="button"
        aria-label="Fechar painel de configurações"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
      />

      <aside
        aria-label="Configurações do agente"
        className={cn(
          "fixed inset-y-0 right-0 z-40 flex h-full w-[min(24rem,92vw)] flex-col border-l border-border bg-background text-foreground shadow-2xl transition-[width] duration-200 dark:bg-[#181818]",
          "lg:static lg:z-auto lg:shrink-0 lg:shadow-none",
          expanded ? "lg:w-[34rem]" : "lg:w-[23.5rem]",
        )}
      >
        <AgentSettingsHeader
          tabLabel={`Configurações de ${agent.name}`}
          canGoBack={view !== "overview"}
          expanded={expanded}
          onBack={() => setView("overview")}
          onToggleExpand={() => setExpanded((prev) => !prev)}
          onClose={onClose}
        />

        {errorMessage && (
          <p
            role="alert"
            className="border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive"
          >
            {errorMessage}
          </p>
        )}

        {view === "instructions" ? (
          <AgentInstructionsView
            agent={agent}
            saving={saving}
            onSave={handleSaveInstructions}
            onCancel={() => setView("overview")}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 no-scrollbar">
            <AgentIdentitySection
              agent={agent}
              saving={saving}
              onUpdate={handleUpdateField}
            />

            <AgentSettingsSections
              agent={agent}
              conversationFileCount={conversationFileCount}
              streaming={streaming}
              saving={saving}
              onChangeModel={(modelId) => handleUpdateField({ modelId })}
              onOpenInstructions={() => setView("instructions")}
            />
          </div>
        )}
      </aside>
    </>
  );
}
