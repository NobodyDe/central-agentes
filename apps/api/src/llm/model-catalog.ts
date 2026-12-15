import type { ProviderId } from "@central-agentes/contracts";

export type CatalogModel = { id: string; label: string; provider: ProviderId };

// Só modelos grátis. A lista grátis muda: confirmar os ids na lista de cada provedor.
export const MODEL_CATALOG: readonly CatalogModel[] = [
  {
    id: "openrouter:nvidia/nemotron-3-ultra-550b-a55b:free",
    label: "Nemotron 3 Ultra (OpenRouter)",
    provider: "openrouter",
  },
  {
    id: "openrouter:nvidia/nemotron-3.5-lightning:free",
    label: "Nemotron 3.5 Lightning (OpenRouter)",
    provider: "openrouter",
  },
  {
    id: "openrouter:nvidia/nemotron-3.5-super-vl:free",
    label: "Nemotron 3.5 Super VL (OpenRouter)",
    provider: "openrouter",
  },
  {
    id: "openrouter:google/gemma-4-31b-it:free",
    label: "Gemma 4 31B (OpenRouter)",
    provider: "openrouter",
  },
  {
    id: "groq:openai/gpt-oss-120b",
    label: "GPT-OSS 120B (Groq)",
    provider: "groq",
  },
  {
    id: "google:gemini-3.8-flash",
    label: "Gemini 3.8 Flash (Google)",
    provider: "google",
  },
];

export const parseModelId = (
  modelId: string,
): { provider: string; model: string } => {
  const index = modelId.indexOf(":");
  if (index === -1) return { provider: modelId, model: "" };
  return {
    provider: modelId.slice(0, index),
    model: modelId.slice(index + 1),
  };
};
