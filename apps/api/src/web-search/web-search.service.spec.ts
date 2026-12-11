import { describe, expect, it, vi } from "vitest";
import { WebSearchService } from "./web-search.service.js";

describe("WebSearchService", () => {
  it("sem backend não oferece ferramenta nem instruções", () => {
    const service = new WebSearchService(null);
    expect(service.tools()).toBeUndefined();
    expect(service.instructions()).toBeUndefined();
  });

  it("com backend oferece webSearch, que devolve os resultados", async () => {
    const backend = {
      search: vi
        .fn()
        .mockResolvedValue([
          { title: "T", url: "https://ex.test", content: "C" },
        ]),
    };
    const tools = new WebSearchService(backend).tools();

    const output = await tools?.webSearch?.execute?.(
      { query: "q" },
      { toolCallId: "c1", messages: [], context: undefined },
    );

    expect(output).toEqual({
      results: [{ title: "T", url: "https://ex.test", content: "C" }],
    });
    expect(backend.search).toHaveBeenCalledWith("q", undefined);
  });

  it("instruções trazem a data de hoje e pedem as fontes", () => {
    const text = new WebSearchService({ search: vi.fn() }).instructions(
      new Date("2026-12-11T15:00:00Z"),
    );
    expect(text).toContain("11 de dezembro de 2026");
    expect(text).toContain("webSearch");
  });
});
