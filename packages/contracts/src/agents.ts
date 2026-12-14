import { z } from "zod";

export const AGENT_DEPARTMENTS = [
  "financeiro",
  "engenheiro",
  "recursos_humanos",
  "diretoria",
  "marketing",
  "vendas",
  "desenvolvedor",
] as const;

export const agentDepartmentSchema = z.enum(AGENT_DEPARTMENTS);

export type AgentDepartment = z.infer<typeof agentDepartmentSchema>;

export const AGENT_DEPARTMENT_LABELS: Record<AgentDepartment, string> = {
  financeiro: "Financeiro",
  engenheiro: "Engenheiro",
  recursos_humanos: "Recursos Humanos",
  diretoria: "Diretoria",
  marketing: "Marketing",
  vendas: "Vendas",
  desenvolvedor: "Desenvolvedor",
};

const LOCAL_AVATAR_PATTERN = /^\/assets\/agents\/[a-zA-Z0-9._-]+$/;

const isValidAvatarUrl = (value: string): boolean => {
  if (LOCAL_AVATAR_PATTERN.test(value)) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

export const agentAvatarUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isValidAvatarUrl, {
    message: "URL de avatar inválida.",
  });

export const AGENT_INSTRUCTIONS_MAX = 4000;

export const agentSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  instructions: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  department: agentDepartmentSchema.nullable(),
  modelId: z.string(),
  usageCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Agent = z.infer<typeof agentSchema>;

export const createAgentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
  instructions: z.string().trim().max(AGENT_INSTRUCTIONS_MAX).optional(),
  avatarUrl: z
    .union([agentAvatarUrlSchema, z.literal("")])
    .nullable()
    .optional(),
  department: agentDepartmentSchema.nullable().optional(),
  modelId: z.string().min(1),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;

export const updateAgentSchema = createAgentSchema.partial();

export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
