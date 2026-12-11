import type { WebSearchResult } from "@central-agentes/contracts";
import { Logger } from "@nestjs/common";
import { type SearchBackend, WebSearchError } from "./search-backend.js";

const TAVILY_URL = "https://api.tavily.com/search";
const TIMEOUT_MS = 15_000;
const MAX_CONTENT_LENGTH = 1_000;

const FAILED = "A pesquisa na web falhou.";
const RATE_LIMITED = "O limite de pesquisas do Tavily foi atingido.";
const REJECTED_KEY = "A chave do Tavily foi recusada.";

const messageFor = (status: number): string => {
  if (status === 401) return REJECTED_KEY;
  if (status === 429 || status === 432 || status === 433) return RATE_LIMITED;
  return FAILED;
};

const truncate = (content: string): string =>
  Array.from(content).slice(0, MAX_CONTENT_LENGTH).join("");

export class TavilyBackend implements SearchBackend {
  private readonly logger = new Logger("TavilyBackend");

  constructor(private readonly apiKey: string) {}

  async search(
    query: string,
    abortSignal?: AbortSignal,
  ): Promise<WebSearchResult[]> {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const signal =
      abortSignal === undefined
        ? timeout
        : AbortSignal.any([abortSignal, timeout]);

    let response: Response;
    try {
      response = await fetch(TAVILY_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          search_depth: "basic",
          topic: "general",
          max_results: 5,
          chunks_per_source: 2,
          include_answer: false,
          include_raw_content: false,
        }),
        signal,
      });
    } catch (error) {
      // O usuário parou a resposta: não é falha da busca.
      if (abortSignal?.aborted) throw error;
      this.logFailure(timeout.aborted ? "tempo esgotado" : "rede");
      throw new WebSearchError(FAILED);
    }

    if (!response.ok) {
      this.logFailure(`HTTP ${response.status}`);
      throw new WebSearchError(messageFor(response.status));
    }

    const body = (await response.json()) as {
      results?: { title: string; url: string; content: string }[];
    };
    return (body.results ?? []).map(({ title, url, content }) => ({
      title,
      url,
      content: truncate(content),
    }));
  }

  // Nunca a consulta nem o corpo da resposta.
  private logFailure(reason: string): void {
    this.logger.warn(`Falha na pesquisa web (Tavily): ${reason}`);
  }
}
