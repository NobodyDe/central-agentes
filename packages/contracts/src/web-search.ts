import { z } from "zod";

export const WEB_SEARCH_TOOL = "webSearch";

export const webSearchInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(400)
    .describe("O que pesquisar na web, em poucas palavras."),
});

export const webSearchResultSchema = z.object({
  title: z.string(),
  url: z.string(),
  content: z.string(),
});

export const webSearchOutputSchema = z.object({
  results: z.array(webSearchResultSchema),
});

export type WebSearchInput = z.infer<typeof webSearchInputSchema>;
export type WebSearchResult = z.infer<typeof webSearchResultSchema>;
export type WebSearchOutput = z.infer<typeof webSearchOutputSchema>;
