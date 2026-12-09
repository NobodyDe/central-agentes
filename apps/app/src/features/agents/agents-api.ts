import {
  agentSchema,
  type CreateAgentInput,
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
