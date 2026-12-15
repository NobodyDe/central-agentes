import { streamText } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LlmService } from "./llm.service.js";
import { ModelUnavailableError } from "./llm-errors.js";
import { parseModelId } from "./model-catalog.js";

describe("LlmService", () => {
  it("listModels marca disponível só quem tem chave", () => {
    const models = new LlmService({ groq: "k" }).listModels();
    expect(models.length).toBeGreaterThan(0);
    for (const model of models) {
      expect(model.available).toBe(model.provider === "groq");
      expect(model.free).toBe(true);
    }
  });

  it("getModel lança ModelUnavailableError para id fora do catálogo", () => {
    const service = new LlmService({ groq: "k" });
    expect(() => service.getModel("groq:nao-existe")).toThrow(
      ModelUnavailableError,
    );
  });

  it("getModel lança ModelUnavailableError para provedor sem chave", () => {
    const service = new LlmService({ groq: "k" });
    expect(() => service.getModel("google:gemini-3.8-flash")).toThrow(
      ModelUnavailableError,
    );
  });

  it.each([
    ["groq", "openai/gpt-oss-120b"],
    ["openrouter", "nvidia/nemotron-3.5-lightning:free"],
    ["openrouter", "nvidia/nemotron-3.5-super-vl:free"],
  ])("resolve %s:%s sem alterar o id do modelo", (provider, id) => {
    const service = new LlmService({ [provider]: "k" });
    const model = service.getModel(`${provider}:${id}`);
    expect(typeof model === "string" ? model : model.modelId).toBe(id);
  });

  it("isAvailable reflete catálogo e chave", () => {
    const service = new LlmService({ groq: "k" });
    expect(service.isAvailable("groq:openai/gpt-oss-120b")).toBe(true);
    expect(service.isAvailable("google:gemini-3.8-flash")).toBe(false);
    expect(service.isAvailable("groq:nao-existe")).toBe(false);
  });

  describe("modelo do OpenRouter pelo registry", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("entrega finishReason e uso no formato do AI SDK 7, sem converter de novo", async () => {
      const chunks = [
        {
          id: "gen-1",
          model: "x",
          choices: [
            {
              index: 0,
              delta: { role: "assistant", content: "Oi" },
              finish_reason: null,
            },
          ],
        },
        {
          id: "gen-1",
          model: "x",
          choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
          usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
        },
      ];
      const sse = `${chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("")}data: [DONE]\n\n`;
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(sse, {
              headers: { "content-type": "text/event-stream" },
            }),
        ),
      );
      const model = new LlmService({ openrouter: "k" }).getModel(
        "openrouter:google/gemma-4-31b-it:free",
      );

      const result = streamText({ model, prompt: "oi" });

      expect(await result.text).toBe("Oi");
      expect(await result.finishReason).toBe("stop");
      const usage = await result.totalUsage;
      expect(usage.inputTokens).toBe(5);
      expect(usage.outputTokens).toBe(2);
      expect(usage.totalTokens).toBe(7);
    });
  });
});

describe("parseModelId", () => {
  it("separa no primeiro ':'", () => {
    expect(parseModelId("openrouter:a/b:free")).toEqual({
      provider: "openrouter",
      model: "a/b:free",
    });
  });
});
