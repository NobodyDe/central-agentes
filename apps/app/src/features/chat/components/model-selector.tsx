import { SparklesIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@/components/ui/select";
import { modelLabelFor, useModels } from "@/features/agents/agents-api";

type ModelSelectorProps = {
  modelId: string;
  streaming: boolean;
  saving: boolean;
  onChange: (modelId: string) => void;
};

export function ModelSelector({
  modelId,
  streaming,
  saving,
  onChange,
}: ModelSelectorProps) {
  const { data: models = [], isPending, isError } = useModels();
  const providers = [...new Set(models.map((model) => model.provider))];
  const label = isPending ? "Carregando…" : modelLabelFor(models, modelId);

  return (
    <Select
      value={modelId}
      onValueChange={onChange}
      disabled={streaming || saving || !models.length}
    >
      <SelectTrigger
        aria-label={`Modelo do agente: ${label}`}
        title={label}
        className="min-w-0 max-w-56 rounded-full border-white/10 bg-[#1e1e1e] px-3 text-xs hover:bg-[#262626]"
      >
        <SparklesIcon className="size-3.5 text-[#d97757]" />
        <span className="truncate">
          {saving ? "Salvando…" : isError ? "Erro ao listar modelos" : label}
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-w-[95vw]">
        <p className="px-3 py-2 text-xs text-muted-foreground">
          A troca vale para todas as conversas deste agente.
        </p>
        {providers.map((provider) => (
          <SelectGroup key={provider}>
            <SelectLabel className="uppercase">{provider}</SelectLabel>
            {models
              .filter((model) => model.provider === provider)
              .map((model) => (
                <SelectItem
                  key={model.id}
                  value={model.id}
                  disabled={!model.available}
                >
                  {model.label.split(" (")[0]}
                  <span className="text-xs text-muted-foreground">
                    {!model.available
                      ? "Indisponível"
                      : model.free
                        ? "Grátis"
                        : "Pago"}
                  </span>
                </SelectItem>
              ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
