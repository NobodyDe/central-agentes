import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { ModelOption } from "@central-agentes/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createProviderRegistry, type LanguageModel } from "ai";
import {
  type LlmFailure,
  ModelUnavailableError,
  toLlmFailure,
} from "./llm-errors.js";
import { MODEL_CATALOG } from "./model-catalog.js";
import { PROVIDER_KEYS, type ProviderKeys } from "./provider-keys.js";

/**
 * O @openrouter/ai-sdk-provider 3.1.0 cria modelos v4, mas o objeto do provedor
 * não declara `specificationVersion`. Sem isso, o `createProviderRegistry` do
 * `ai` 7.1.1 trata o provedor como v2 e converte de novo a saída dos modelos:
 * `finishReason` vira objeto e os tokens viram texto. Declarar v4 evita a
 * conversão dupla.
 */
function openRouterProvider(apiKey: string) {
  return Object.assign(createOpenRouter({ apiKey }), {
    specificationVersion: "v4" as const,
  });
}

@Injectable()
export class LlmService {
  private readonly registry;

  constructor(@Inject(PROVIDER_KEYS) private readonly keys: ProviderKeys) {
    this.registry = createProviderRegistry({
      ...(keys.openrouter && {
        openrouter: openRouterProvider(keys.openrouter),
      }),
      ...(keys.groq && { groq: createGroq({ apiKey: keys.groq }) }),
      ...(keys.google && {
        google: createGoogleGenerativeAI({ apiKey: keys.google }),
      }),
    });
  }

  listModels(): ModelOption[] {
    return MODEL_CATALOG.map((model) => ({
      ...model,
      free: true,
      available: Boolean(this.keys[model.provider]),
    }));
  }

  isAvailable(modelId: string): boolean {
    const model = MODEL_CATALOG.find((m) => m.id === modelId);
    return model !== undefined && Boolean(this.keys[model.provider]);
  }

  getModel(modelId: string): LanguageModel {
    if (!this.isAvailable(modelId)) throw new ModelUnavailableError(modelId);
    return (
      this.registry as unknown as {
        languageModel(id: string): LanguageModel;
      }
    ).languageModel(modelId);
  }

  describeError(error: unknown): LlmFailure {
    return toLlmFailure(error);
  }
}
