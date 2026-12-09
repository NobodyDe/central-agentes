import {
  type Agent,
  type CreateAgentInput,
  createAgentSchema,
} from "@central-agentes/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useCreateAgent, useModels, useUpdateAgent } from "../agents-api";

type AgentFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent?: Agent;
};

const EMPTY_VALUES: CreateAgentInput = {
  name: "",
  description: "",
  modelId: "",
};

export function AgentFormSheet({
  open,
  onOpenChange,
  agent,
}: AgentFormSheetProps) {
  const models = useModels();
  const createAgent = useCreateAgent();
  const updateAgent = useUpdateAgent();
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateAgentInput>({
    resolver: zodResolver(createAgentSchema),
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    setApiError(null);
    reset(
      agent
        ? {
            name: agent.name,
            description: agent.description ?? "",
            modelId: agent.modelId,
          }
        : EMPTY_VALUES,
    );
  }, [open, agent, reset]);

  const catalog = models.data ?? [];
  const currentIsUnknown =
    agent !== undefined && !catalog.some((m) => m.id === agent.modelId);
  const pending = createAgent.isPending || updateAgent.isPending;

  async function onSubmit(values: CreateAgentInput) {
    setApiError(null);
    try {
      if (agent) {
        // Modelo só vai se mudou: um agente com modelo indisponível ainda
        // pode ser renomeado.
        const { modelId, ...rest } = values;
        const input = modelId === agent.modelId ? rest : values;
        await updateAgent.mutateAsync({ id: agent.id, input });
      } else {
        await createAgent.mutateAsync(values);
      }
      onOpenChange(false);
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : "Não foi possível salvar.",
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{agent ? "Editar agente" : "Novo agente"}</SheetTitle>
          <SheetDescription>
            Defina o nome, uma descrição opcional e o modelo de IA do agente.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex flex-1 flex-col gap-4 px-4"
        >
          <div className="space-y-2">
            <Label htmlFor="agent-name">Nome</Label>
            <Input
              id="agent-name"
              autoComplete="off"
              aria-invalid={errors.name ? true : undefined}
              {...register("name")}
            />
            {errors.name && (
              <p role="alert" className="text-sm text-destructive">
                Informe o nome do agente (até 80 caracteres).
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="agent-description">Descrição (opcional)</Label>
            <Textarea
              id="agent-description"
              rows={3}
              aria-invalid={errors.description ? true : undefined}
              {...register("description")}
            />
            {errors.description && (
              <p role="alert" className="text-sm text-destructive">
                A descrição pode ter no máximo 500 caracteres.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="agent-model">Modelo</Label>
            <Controller
              control={control}
              name="modelId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="agent-model"
                    className="w-full"
                    aria-invalid={errors.modelId ? true : undefined}
                  >
                    <SelectValue placeholder="Escolha um modelo" />
                  </SelectTrigger>
                  <SelectContent>
                    {currentIsUnknown && agent && (
                      <SelectItem value={agent.modelId} disabled>
                        {agent.modelId} (indisponível)
                      </SelectItem>
                    )}
                    {catalog.map((model) => (
                      <SelectItem
                        key={model.id}
                        value={model.id}
                        disabled={!model.available}
                      >
                        {model.label}
                        {model.free ? " (grátis)" : ""}
                        {model.available ? "" : " (indisponível)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.modelId && (
              <p role="alert" className="text-sm text-destructive">
                Escolha um modelo.
              </p>
            )}
            {models.isError && (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar os modelos.
              </p>
            )}
          </div>

          {apiError && (
            <p
              role="alert"
              className="whitespace-pre-line text-sm text-destructive"
            >
              {apiError}
            </p>
          )}

          <SheetFooter className="px-0">
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : "Salvar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
