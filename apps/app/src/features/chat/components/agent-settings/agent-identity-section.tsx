import {
  AGENT_DEPARTMENT_LABELS,
  AGENT_DEPARTMENTS,
  type Agent,
  type AgentDepartment,
  type UpdateAgentInput,
} from "@central-agentes/contracts";
import { cn } from "cn";
import { CheckIcon, PencilIcon, XIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AGENT_AVATARS } from "@/features/agents/agent-avatars";
import { AgentAvatar } from "@/features/agents/components/agent-avatar";

const NONE_DEPARTMENT = "__none__";

type AgentIdentitySectionProps = {
  agent: Agent;
  saving: boolean;
  onUpdate: (input: UpdateAgentInput) => void;
};

export function AgentIdentitySection({
  agent,
  saving,
  onUpdate,
}: AgentIdentitySectionProps) {
  const nameId = useId();
  const departmentId = useId();
  const descriptionId = useId();

  const [name, setName] = useState(agent.name);
  const [description, setDescription] = useState(agent.description ?? "");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);

  useEffect(() => {
    setName(agent.name);
  }, [agent.name]);

  useEffect(() => {
    setDescription(agent.description ?? "");
  }, [agent.description]);

  function handleNameBlur() {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(agent.name);
      return;
    }
    if (trimmed !== agent.name) {
      setName(trimmed);
      onUpdate({ name: trimmed });
    }
  }

  function handleDescriptionBlur() {
    const trimmed = description.trim();
    const current = (agent.description ?? "").trim();
    if (trimmed !== current) {
      setDescription(trimmed);
      onUpdate({ description: trimmed });
    }
  }

  function handleDepartmentChange(value: string) {
    const nextDepartment: AgentDepartment | null =
      value === NONE_DEPARTMENT ? null : (value as AgentDepartment);
    if (nextDepartment !== agent.department) {
      onUpdate({ department: nextDepartment });
    }
  }

  function handleAvatarSelect(avatarUrl: string | null) {
    setAvatarPickerOpen(false);
    if (avatarUrl !== agent.avatarUrl) {
      onUpdate({ avatarUrl });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Centered avatar with edit badge */}
      <div className="flex justify-center pt-1 pb-0.5">
        <Popover open={avatarPickerOpen} onOpenChange={setAvatarPickerOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={saving}
              aria-label="Alterar avatar do agente"
              title="Alterar avatar"
              className="group relative cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AgentAvatar
                name={agent.name}
                avatarUrl={agent.avatarUrl}
                className="size-18 rounded-full"
                imageClassName="rounded-full object-cover"
              />
              <span className="absolute right-0 bottom-0 flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors group-hover:bg-accent dark:border-white/15 dark:bg-[#242424]">
                <PencilIcon className="size-3" />
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="center"
            sideOffset={8}
            className="w-72 rounded-xl border border-border bg-popover p-3 shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-foreground">
                Escolher avatar
              </p>
              {agent.avatarUrl && (
                <button
                  type="button"
                  onClick={() => handleAvatarSelect(null)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <XIcon className="size-3" />
                  Remover
                </button>
              )}
            </div>
            <div className="grid max-h-56 grid-cols-5 gap-2 overflow-y-auto p-0.5 no-scrollbar">
              {AGENT_AVATARS.map((option) => {
                const selected = agent.avatarUrl === option.url;
                return (
                  <button
                    key={option.id}
                    type="button"
                    title={option.label}
                    aria-label={option.label}
                    aria-pressed={selected}
                    onClick={() => handleAvatarSelect(option.url)}
                    className={cn(
                      "relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-all hover:scale-105",
                      selected
                        ? "border-foreground ring-2 ring-foreground/30"
                        : "border-border hover:border-muted-foreground/60",
                    )}
                  >
                    <img
                      src={option.url}
                      alt={option.label}
                      className="size-full object-cover"
                    />
                    {selected && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                        <CheckIcon className="size-4" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Nome */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={nameId}
          className="px-0.5 text-xs font-medium text-muted-foreground"
        >
          Nome
        </label>
        <input
          id={nameId}
          type="text"
          value={name}
          maxLength={80}
          disabled={saving}
          onChange={(event) => setName(event.target.value)}
          onBlur={handleNameBlur}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          placeholder="Nome do agente"
          className="h-9.5 w-full rounded-xl border border-border bg-card/80 px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-ring dark:bg-white/[0.03]"
        />
      </div>

      {/* Departamento (mapeado do campo real do agente no lugar de Título) */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={departmentId}
          className="px-0.5 text-xs font-medium text-muted-foreground"
        >
          Departamento
        </label>
        <Select
          value={agent.department ?? NONE_DEPARTMENT}
          onValueChange={handleDepartmentChange}
          disabled={saving}
        >
          <SelectTrigger
            id={departmentId}
            className="h-9.5 w-full rounded-xl border border-border bg-card/80 px-3 text-sm text-foreground shadow-none dark:bg-white/[0.03]"
          >
            <SelectValue placeholder="Sem departamento" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={NONE_DEPARTMENT}>Sem departamento</SelectItem>
            {AGENT_DEPARTMENTS.map((dept) => (
              <SelectItem key={dept} value={dept}>
                {AGENT_DEPARTMENT_LABELS[dept]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Descrição */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={descriptionId}
          className="px-0.5 text-xs font-medium text-muted-foreground"
        >
          Descrição
        </label>
        <textarea
          id={descriptionId}
          value={description}
          maxLength={500}
          rows={3}
          disabled={saving}
          onChange={(event) => setDescription(event.target.value)}
          onBlur={handleDescriptionBlur}
          placeholder="Descreva o que este agente faz..."
          className="min-h-20 w-full resize-y rounded-xl border border-border bg-card/80 px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-ring dark:bg-white/[0.03]"
        />
      </div>
    </div>
  );
}
