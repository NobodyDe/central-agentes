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

export function useModels() {
  return useQuery({
    queryKey: ["models"],
    queryFn: () => apiGet("/models", z.array(modelOptionSchema)),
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
    queryKey: ["agents"],
    queryFn: () => apiGet("/agents", z.array(agentSchema)),
  });
}

export function useCreateAgent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAgentInput) =>
      apiSend("POST", "/agents", input, agentSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agents"] }),
  });
}

export function useUpdateAgent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateAgentInput }) =>
      apiSend("PATCH", `/agents/${id}`, input, agentSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agents"] }),
  });
}
