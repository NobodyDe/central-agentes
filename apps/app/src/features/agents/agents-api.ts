import {
  agentSchema,
  type CreateAgentInput,
  type ModelOption,
  modelOptionSchema,
  type UpdateAgentInput,
} from "@central-agentes/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiGet, apiSend } from "@/lib/api-client";

export const agentKeys = {
  all: ["agents"] as const,
  models: ["models"] as const,
};

export function useModels() {
  return useQuery({
    queryKey: agentKeys.models,
    queryFn: () => apiGet("/models", z.array(modelOptionSchema)),
    // Catálogo quase não muda: 10 min sem refetch.
    staleTime: 10 * 60_000,
  });
}

// Modelo fora do catálogo ou sem chave do provedor aparece como indisponível.
export function modelLabelFor(
  models: ModelOption[] | undefined,
  modelId: string,
): string {
  const found = models?.find((m) => m.id === modelId);
  if (!found) return `${modelId} (indisponível)`;
  return found.available ? found.label : `${found.label} (indisponível)`;
}

export function useAgents() {
  return useQuery({
    queryKey: agentKeys.all,
    queryFn: () => apiGet("/agents", z.array(agentSchema)),
  });
}

export function useCreateAgent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAgentInput) =>
      apiSend("POST", "/agents", input, agentSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: agentKeys.all }),
  });
}

export function useUpdateAgent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateAgentInput }) =>
      apiSend("PATCH", `/agents/${id}`, input, agentSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: agentKeys.all }),
  });
}
