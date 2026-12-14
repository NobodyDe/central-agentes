import {
  WEB_SEARCH_TOOL,
  webSearchInputSchema,
  webSearchOutputSchema,
} from "@central-agentes/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { type ToolSet, tool } from "ai";
import { SEARCH_BACKEND, type SearchBackend } from "./search-backend.js";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "America/Sao_Paulo",
});

@Injectable()
export class WebSearchService {
  constructor(
    @Inject(SEARCH_BACKEND) private readonly backend: SearchBackend | null,
  ) {}

  tools(allow?: (query: string) => boolean): ToolSet | undefined {
    const backend = this.backend;
    if (backend === null) return undefined;
    return {
      [WEB_SEARCH_TOOL]: tool({
        description:
          "Pesquisa na internet. Use para fatos recentes, notícias, preços, documentação ou qualquer coisa que você não saiba com certeza. Devolve título, URL e trechos de cada página.",
        inputSchema: webSearchInputSchema,
        outputSchema: webSearchOutputSchema,
        execute: async ({ query }, { abortSignal }) => ({
          results:
            !allow || allow(query)
              ? await backend.search(query, abortSignal)
              : [],
        }),
      }),
    };
  }

  instructions(now: Date = new Date()): string | undefined {
    if (this.backend === null) return undefined;
    return `Hoje é ${dateFormat.format(now)}. Você tem a ferramenta webSearch para pesquisar na internet informações atuais ou que você não sabe com certeza. Quando usar resultados da pesquisa, cite as fontes no texto como links Markdown no formato [título](url).`;
  }
}
