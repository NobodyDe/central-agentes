import type { ProviderId } from "@central-agentes/contracts";

export const PROVIDER_KEYS = Symbol("PROVIDER_KEYS");

export type ProviderKeys = Partial<Record<ProviderId, string>>;

const ENV_NAMES: Record<ProviderId, string> = {
  openrouter: "OPENROUTER_API_KEY",
  groq: "GROQ_API_KEY",
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
};

export const readProviderKeys = (env: NodeJS.ProcessEnv): ProviderKeys => {
  const keys: ProviderKeys = {};
  for (const provider of Object.keys(ENV_NAMES) as ProviderId[]) {
    const value = env[ENV_NAMES[provider]];
    if (value) keys[provider] = value;
  }
  return keys;
};
