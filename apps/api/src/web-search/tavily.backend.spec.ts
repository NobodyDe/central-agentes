import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSearchError } from "./search-backend.js";
import { TavilyBackend } from "./tavily.backend.js";

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe("TavilyBackend", () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("envia a busca ao Tavily e devolve título, url e conteúdo cortado", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        results: [
          {
            title: "T",
            url: "https://ex.test/a",
            content: "x".repeat(1500),
            score: 0.9,
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const results = await new TavilyBackend("tvly-test").search("clima em SP");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.tavily.com/search");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer tvly-test",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(init.body as string)).toEqual({
      query: "clima em SP",
      search_depth: "basic",
      topic: "general",
      max_results: 5,
      chunks_per_source: 2,
      include_answer: false,
      include_raw_content: false,
    });
    expect(results).toEqual([
      { title: "T", url: "https://ex.test/a", content: "x".repeat(1000) },
    ]);
  });

  it.each([
    [401, "A chave do Tavily foi recusada."],
    [429, "O limite de pesquisas do Tavily foi atingido."],
    [432, "O limite de pesquisas do Tavily foi atingido."],
    [433, "O limite de pesquisas do Tavily foi atingido."],
    [500, "A pesquisa na web falhou."],
  ])(
    "HTTP %i vira WebSearchError com mensagem em português",
    async (status, message) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            jsonResponse(status, { detail: { error: "segredo tvly-test" } }),
          ),
      );

      const error = await new TavilyBackend("tvly-test")
        .search("q")
        .catch((e) => e);

      expect(error).toBeInstanceOf(WebSearchError);
      expect(error.message).toBe(message);
    },
  );

  it("falha de rede vira WebSearchError genérico", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    await expect(new TavilyBackend("tvly-test").search("q")).rejects.toThrow(
      "A pesquisa na web falhou.",
    );
  });
});
