import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 20_000;
export const HISTORY_LIMIT = 20;

export const messageStatusSchema = z.enum(["completa", "interrompida", "erro"]);

export type MessageStatus = z.infer<typeof messageStatusSchema>;

export const usageSummarySchema = z.object({
  inputTokens: z.number().int().min(0).optional(),
  outputTokens: z.number().int().min(0).optional(),
  totalTokens: z.number().int().min(0).optional(),
});

export type UsageSummary = z.infer<typeof usageSummarySchema>;

export const messageMetadataSchema = z.object({
  status: messageStatusSchema.optional(),
  model: z.string().optional(),
  usage: usageSummarySchema.optional(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

const textPartSchema = z.object({
  type: z.literal("text"),
  text: z
    .string()
    .max(MAX_MESSAGE_LENGTH)
    .refine((text) => text.trim().length > 0),
});

export const userTextMessageSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  role: z.literal("user"),
  parts: z.tuple([textPartSchema]),
  metadata: z.unknown().optional(),
});

export const chatTriggerSchema = z.enum([
  "submit-message",
  "regenerate-message",
]);

export const chatRequestSchema = z.object({
  message: userTextMessageSchema,
  trigger: chatTriggerSchema,
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.looseObject({ type: z.string() })),
  metadata: messageMetadataSchema.optional(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
