import {
  type ChatMessage,
  type ConversationSummary,
  type CreateConversationInput,
  chatMessageSchema,
  conversationSummarySchema,
} from "@central-agentes/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useNavigate } from "react-router";
import { z } from "zod";
import { apiGet, apiSend } from "@/lib/api-client";

export const conversationKeys = {
  all: ["conversations"] as const,
  messages: (id: string) => ["conversations", id, "messages"] as const,
};

export function useConversations() {
  return useQuery({
    queryKey: conversationKeys.all,
    queryFn: () => apiGet("/conversations", z.array(conversationSummarySchema)),
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateConversationInput) =>
      apiSend("POST", "/conversations", input, conversationSummarySchema),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: conversationKeys.all }),
  });
}

// Cria a conversa e abre /chat/:id. Ignora chamadas enquanto uma está em curso.
export function useStartChat() {
  const createConversation = useCreateConversation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inFlight = useRef(false);

  async function startChat(agentId: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const created = await createConversation.mutateAsync({ agentId });
      // A lista em cache pode estar velha (ex.: vindo do Menu Principal):
      // sem isso, /chat/:id mostraria "Conversa não encontrada." por um instante.
      queryClient.setQueryData<ConversationSummary[]>(
        conversationKeys.all,
        (current) =>
          current === undefined || current.some((c) => c.id === created.id)
            ? current
            : [created, ...current],
      );
      navigate(`/chat/${created.id}`);
    } finally {
      inFlight.current = false;
    }
  }

  return { startChat, isPending: createConversation.isPending };
}

export function useConversationMessages(id: string) {
  return useQuery({
    queryKey: conversationKeys.messages(id),
    queryFn: () =>
      apiGet(`/conversations/${id}/messages`, z.array(chatMessageSchema)),
    // O histórico só alimenta o useChat na montagem: não guardar cópia velha.
    // Conversa inexistente (404) não repete: retry padrão em lib/query-client.
    gcTime: 0,
  });
}

export type { ChatMessage, ConversationSummary };
