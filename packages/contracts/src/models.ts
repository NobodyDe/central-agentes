import { z } from "zod";

export const providerIdSchema = z.enum(["openrouter", "groq", "google"]);

export type ProviderId = z.infer<typeof providerIdSchema>;

export const modelOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  provider: providerIdSchema,
  free: z.boolean(),
  available: z.boolean(),
});

export type ModelOption = z.infer<typeof modelOptionSchema>;
