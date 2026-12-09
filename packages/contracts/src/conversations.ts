import { z } from "zod";

export const conversationSummarySchema = z.object({
  id: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  title: z.string().nullable(),
  lastMessagePreview: z.string().nullable(),
  updatedAt: z.iso.datetime(),
});

export type ConversationSummary = z.infer<typeof conversationSummarySchema>;

export const createConversationSchema = z.object({
  agentId: z.string().min(1),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
