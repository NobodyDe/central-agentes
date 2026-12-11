import type { AgentDepartment } from "@central-agentes/contracts";

export type AgentAvatarOption = {
  id: string;
  label: string;
  url: string;
};

// Catálogo local temporário em public/assets/agents; futuramente apontará para o blob store.
export const AGENT_AVATARS: readonly AgentAvatarOption[] = [
  { id: "1", label: "Avatar Azul", url: "/assets/agents/1.png" },
  { id: "2", label: "Avatar 2", url: "/assets/agents/2.png" },
  { id: "3", label: "Avatar 3", url: "/assets/agents/3.png" },
  { id: "4", label: "Avatar 4", url: "/assets/agents/4.png" },
  { id: "5", label: "Avatar 5", url: "/assets/agents/5.png" },
  { id: "6", label: "Avatar 6", url: "/assets/agents/6.png" },
  { id: "7", label: "Avatar 7", url: "/assets/agents/7.png" },
  { id: "raposa", label: "Raposa", url: "/assets/agents/raposa.png" },
  { id: "coruja", label: "Coruja", url: "/assets/agents/coruja.png" },
  { id: "cachorro", label: "Cachorro", url: "/assets/agents/cachorro.png" },
  { id: "gata", label: "Gata", url: "/assets/agents/gata.png" },
  { id: "crocodilo", label: "Crocodilo", url: "/assets/agents/crocodilo.png" },
  { id: "homem1", label: "Especialista M1", url: "/assets/agents/homem1.png" },
  {
    id: "homem_senior",
    label: "Sênior M",
    url: "/assets/agents/homem_senior.png",
  },
  {
    id: "mulher1",
    label: "Especialista F1",
    url: "/assets/agents/mulher1.png",
  },
  {
    id: "mulher2",
    label: "Especialista F2",
    url: "/assets/agents/mulher2.png",
  },
  {
    id: "mulher_senior",
    label: "Sênior F",
    url: "/assets/agents/mulher_senior.png",
  },
] as const;

const DEPARTMENT_GRADIENTS: Record<AgentDepartment, string> = {
  financeiro:
    "from-emerald-500/25 via-emerald-950/20 to-card dark:from-emerald-500/25 dark:via-emerald-950/50 dark:to-zinc-950",
  engenheiro:
    "from-orange-500/25 via-amber-950/20 to-card dark:from-orange-500/25 dark:via-amber-950/50 dark:to-zinc-950",
  recursos_humanos:
    "from-pink-500/25 via-rose-950/20 to-card dark:from-pink-500/25 dark:via-rose-950/50 dark:to-zinc-950",
  diretoria:
    "from-amber-500/25 via-yellow-950/20 to-card dark:from-amber-500/25 dark:via-yellow-950/50 dark:to-zinc-950",
  marketing:
    "from-fuchsia-500/25 via-purple-950/20 to-card dark:from-fuchsia-500/25 dark:via-purple-950/50 dark:to-zinc-950",
  vendas:
    "from-rose-500/25 via-red-950/20 to-card dark:from-rose-500/25 dark:via-red-950/50 dark:to-zinc-950",
  desenvolvedor:
    "from-indigo-500/25 via-violet-950/20 to-card dark:from-indigo-500/25 dark:via-violet-950/50 dark:to-zinc-950",
};

const FALLBACK_GRADIENTS = [
  "from-rose-500/25 via-red-950/20 to-card dark:from-rose-500/25 dark:via-red-950/50 dark:to-zinc-950",
  "from-orange-500/25 via-amber-950/20 to-card dark:from-orange-500/25 dark:via-amber-950/50 dark:to-zinc-950",
  "from-indigo-500/25 via-violet-950/20 to-card dark:from-indigo-500/25 dark:via-violet-950/50 dark:to-zinc-950",
  "from-fuchsia-500/25 via-pink-950/20 to-card dark:from-fuchsia-500/25 dark:via-pink-950/50 dark:to-zinc-950",
] as const;

export function featuredBannerGradient(
  department: AgentDepartment | null,
  seed: string,
): string {
  if (department !== null) {
    return DEPARTMENT_GRADIENTS[department];
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];
}

export function agentInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}
