import { describe, expect, it } from "vitest";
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

  it("getModel devolve o modelo do provedor configurado", () => {
    const service = new LlmService({ groq: "k" });
    const model = service.getModel("groq:openai/gpt-oss-120b");
    expect(typeof model === "string" ? model : model.modelId).toBe(
      "openai/gpt-oss-120b",
    );
  });

  it("isAvailable reflete catálogo e chave", () => {
    const service = new LlmService({ groq: "k" });
    expect(service.isAvailable("groq:openai/gpt-oss-120b")).toBe(true);
    expect(service.isAvailable("google:gemini-3.8-flash")).toBe(false);
    expect(service.isAvailable("groq:nao-existe")).toBe(false);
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
