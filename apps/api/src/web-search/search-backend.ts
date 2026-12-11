import type { WebSearchResult } from "@central-agentes/contracts";

export const SEARCH_BACKEND = Symbol("SEARCH_BACKEND");

export interface SearchBackend {
  search(query: string, abortSignal?: AbortSignal): Promise<WebSearchResult[]>;
}

export class WebSearchError extends Error {
  override name = "WebSearchError";
}
