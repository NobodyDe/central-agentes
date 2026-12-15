import { AGENT_INSTRUCTIONS_MAX, type Agent } from "@central-agentes/contracts";
import { FileTextIcon, SparklesIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const INSTRUCTIONS_TEMPLATE = `## Função
Você é um agente especialista em ...

## Como trabalhar
- Seja objetivo e claro nas respostas.
- Se faltar informação, pergunte antes de responder.

## Resultado esperado
...`;

type AgentInstructionsViewProps = {
  agent: Agent;
  saving: boolean;
  onSave: (instructions: string) => Promise<void> | void;
  onCancel: () => void;
};

export function AgentInstructionsView({
  agent,
  saving,
  onSave,
  onCancel,
}: AgentInstructionsViewProps) {
  const initialValue = agent.instructions ?? "";
  const [draft, setDraft] = useState(initialValue);

  useEffect(() => {
    setDraft(agent.instructions ?? "");
  }, [agent.instructions]);

  const trimmed = draft.trim();
  const isDirty = trimmed !== initialValue.trim();

  async function handleSubmit() {
    if (!isDirty || saving) return;
    await onSave(trimmed);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FileTextIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-foreground">Instruções</h2>
        </div>

        {draft.trim().length === 0 && (
          <button
            type="button"
            disabled={saving}
            onClick={() => setDraft(INSTRUCTIONS_TEMPLATE)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SparklesIcon className="size-3.5" />
            Usar modelo
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Defina o comportamento, regras e formato de resposta de{" "}
          <span className="font-medium text-foreground">{agent.name}</span>. As
          alterações valem para as próximas mensagens.
        </p>

        <textarea
          value={draft}
          maxLength={AGENT_INSTRUCTIONS_MAX}
          disabled={saving}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Escreva as instruções do sistema para este agente..."
          aria-label="Instruções do agente"
          className="min-h-64 flex-1 resize-none rounded-xl border border-border bg-card/80 p-3 font-mono text-xs leading-relaxed text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/70 focus:border-ring dark:bg-white/[0.03]"
        />

        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{isDirty ? "Alterações não salvas" : "Salvo"}</span>
          <span>
            {draft.length} / {AGENT_INSTRUCTIONS_MAX}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!isDirty || saving}
          onClick={handleSubmit}
        >
          {saving ? "Salvando…" : "Salvar instruções"}
        </Button>
      </div>
    </div>
  );
}
