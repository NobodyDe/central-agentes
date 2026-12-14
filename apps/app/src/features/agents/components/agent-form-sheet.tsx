import {
  AGENT_DEPARTMENT_LABELS,
  AGENT_DEPARTMENTS,
  AGENT_INSTRUCTIONS_MAX,
  type Agent,
  type AgentDepartment,
  type CreateAgentInput,
  createAgentSchema,
} from "@central-agentes/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { CheckIcon, XIcon } from "lucide-react";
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
import { AGENT_AVATARS } from "../agent-avatars";
import { useCreateAgent, useModels, useUpdateAgent } from "../agents-api";
import { AgentAvatar } from "./agent-avatar";

type AgentFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agent?: Agent;
};

const NONE_DEPARTMENT = "__none__";

const AGENT_INSTRUCTIONS_TEMPLATE = `## Função
Você é um agente que ...

## Como trabalhar
- ...
- Se faltar informação, pergunte antes de responder.

## Resultado esperado
...`;

const EMPTY_VALUES: CreateAgentInput = {
  name: "",
  description: "",
  instructions: "",
  avatarUrl: null,
  department: null,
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
    setValue,
    watch,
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
            instructions: agent.instructions ?? "",
            avatarUrl: agent.avatarUrl,
            department: agent.department,
            modelId: agent.modelId,
          }
        : EMPTY_VALUES,
    );
  }, [open, agent, reset]);

  const currentName = watch("name") || "Novo agente";
  const instructionsValue = watch("instructions") ?? "";
  const catalog = models.data ?? [];
  const currentIsUnknown =
    agent !== undefined && !catalog.some((m) => m.id === agent.modelId);
  const pending = createAgent.isPending || updateAgent.isPending;

  async function onSubmit(values: CreateAgentInput) {
    setApiError(null);
    const normalizedValues: CreateAgentInput = {
      ...values,
      avatarUrl: values.avatarUrl || null,
      department: values.department ?? null,
    };
    try {
      if (agent) {
        // Modelo só vai se mudou: um agente com modelo indisponível ainda
        // pode ser editado normalmente.
        const { modelId, ...rest } = normalizedValues;
        const input = modelId === agent.modelId ? rest : normalizedValues;
        await updateAgent.mutateAsync({ id: agent.id, input });
      } else {
        await createAgent.mutateAsync(normalizedValues);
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
      <SheetContent className="flex flex-col overflow-hidden sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{agent ? "Editar agente" : "Novo agente"}</SheetTitle>
          <SheetDescription>
            Escolha um avatar, defina a diretoria, descrição e o modelo de IA.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2"
        >
          <Controller
            control={control}
            name="avatarUrl"
            render={({ field }) => {
              const selectedUrl = field.value ?? null;
              return (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Foto do agente (opcional)</Label>
                    {selectedUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => field.onChange(null)}
                        className="h-6 gap-1 px-2 text-xs text-muted-foreground"
                      >
                        <XIcon className="size-3" />
                        Remover foto
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 p-2.5">
                    <AgentAvatar
                      name={currentName}
                      avatarUrl={selectedUrl}
                      fallbackIcon
                      className="size-12 shrink-0 rounded-xl after:rounded-xl"
                      imageClassName="rounded-xl p-0.5"
                    />
                    <div className="min-w-0 text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">
                        {selectedUrl
                          ? (AGENT_AVATARS.find((a) => a.url === selectedUrl)
                              ?.label ?? "Avatar selecionado")
                          : "Sem foto selecionada"}
                      </p>
                      <p>Selecione um dos avatares disponíveis abaixo.</p>
                    </div>
                  </div>

                  <div className="grid max-h-44 grid-cols-6 gap-2 overflow-y-auto rounded-xl border border-border/60 p-2">
                    {AGENT_AVATARS.map((avatar) => {
                      const isSelected = selectedUrl === avatar.url;
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          title={avatar.label}
                          aria-label={`Selecionar ${avatar.label}`}
                          aria-pressed={isSelected}
                          onClick={() =>
                            field.onChange(isSelected ? null : avatar.url)
                          }
                          className={cn(
                            "relative flex aspect-square items-center justify-center rounded-lg border bg-muted/40 p-1 transition-all hover:scale-105 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-ring",
                            isSelected
                              ? "border-primary ring-2 ring-primary/40"
                              : "border-transparent",
                          )}
                        >
                          <img
                            src={avatar.url}
                            alt={avatar.label}
                            loading="lazy"
                            className="size-full object-contain"
                          />
                          {isSelected && (
                            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                              <CheckIcon className="size-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }}
          />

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
            <Label htmlFor="agent-department">Diretoria (opcional)</Label>
            <Controller
              control={control}
              name="department"
              render={({ field }) => (
                <Select
                  value={field.value ?? NONE_DEPARTMENT}
                  onValueChange={(val) =>
                    field.onChange(
                      val === NONE_DEPARTMENT ? null : (val as AgentDepartment),
                    )
                  }
                >
                  <SelectTrigger id="agent-department" className="w-full">
                    <SelectValue placeholder="Selecione uma diretoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_DEPARTMENT}>
                      Sem diretoria
                    </SelectItem>
                    {AGENT_DEPARTMENTS.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {AGENT_DEPARTMENT_LABELS[dept]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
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
            <Label htmlFor="agent-instructions">Instruções (opcional)</Label>
            <Textarea
              id="agent-instructions"
              rows={10}
              className="font-mono text-sm"
              placeholder={AGENT_INSTRUCTIONS_TEMPLATE}
              aria-invalid={errors.instructions ? true : undefined}
              {...register("instructions")}
            />
            <div className="flex items-center justify-between gap-2">
              <div>
                {instructionsValue === "" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setValue("instructions", AGENT_INSTRUCTIONS_TEMPLATE, {
                        shouldDirty: true,
                      })
                    }
                  >
                    Usar modelo
                  </Button>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {instructionsValue.length}/{AGENT_INSTRUCTIONS_MAX}
              </span>
            </div>
            {errors.instructions && (
              <p role="alert" className="text-sm text-destructive">
                As instruções podem ter no máximo {AGENT_INSTRUCTIONS_MAX}{" "}
                caracteres.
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

          <SheetFooter className="mt-auto px-0 pt-2">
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
