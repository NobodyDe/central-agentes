import {
  type ChatMessage,
  type ConversationSummary,
  type CreateConversationInput,
  chatMessageSchema,
  conversationSummarySchema,
} from "@central-agentes/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiGet, apiSend } from "@/lib/api-client";

export function useConversations() {
  return useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiGet("/conversations", z.array(conversationSummarySchema)),
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateConversationInput) =>
      apiSend("POST", "/conversations", input, conversationSummarySchema),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
  });
}

export function useConversationMessages(id: string) {
  return useQuery({
    queryKey: ["conversations", id, "messages"],
    queryFn: () =>
      apiGet(`/conversations/${id}/messages`, z.array(chatMessageSchema)),
    // O histórico só alimenta o useChat na montagem: não guardar cópia velha.
    gcTime: 0,
  });
}

export type { ChatMessage, ConversationSummary };
