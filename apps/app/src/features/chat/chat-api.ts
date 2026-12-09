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

// Cria a conversa e abre /chat/:id. Ignora chamadas enquanto uma está em curso.
export function useStartChat() {
  const createConversation = useCreateConversation();
  const navigate = useNavigate();
  const inFlight = useRef(false);

  async function startChat(agentId: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const created = await createConversation.mutateAsync({ agentId });
      navigate(`/chat/${created.id}`);
    } finally {
      inFlight.current = false;
    }
  }

  return { startChat, isPending: createConversation.isPending };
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
