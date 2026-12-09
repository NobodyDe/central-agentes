import { APICallError, NoSuchModelError, RetryError } from "ai";

export type LlmErrorCode =
  | "rate_limit"
  | "invalid_key"
  | "model_unavailable"
  | "context_too_long"
  | "provider_unavailable"
  | "unknown";

export type LlmFailure = { code: LlmErrorCode; message: string };

export class ModelUnavailableError extends Error {
  constructor(readonly modelId: string) {
    super(`Modelo indisponível: ${modelId}`);
    this.name = "ModelUnavailableError";
  }
}

export const LLM_ERROR_MESSAGES: Record<LlmErrorCode, string> = {
  rate_limit:
    "Este modelo grátis atingiu o limite agora. Tente outro modelo ou mais tarde.",
  invalid_key: "A chave do provedor foi recusada. Confira o .env da API.",
  model_unavailable:
    "Este modelo não está mais disponível. Troque o modelo do agente.",
  context_too_long:
    "Esta conversa ficou longa demais para este modelo. Comece um chat novo ou troque o modelo.",
  provider_unavailable: "O provedor não respondeu. Tente de novo.",
  unknown: "Algo deu errado ao gerar a resposta. Tente de novo.",
};

// O Gemini recusa chave inválida ou vencida com 400 (API_KEY_INVALID).
const API_KEY_PATTERN = /api[_ ]?key/i;
const CONTEXT_PATTERN =
  /context[_ ]?(length|window)|maximum context|too many tokens|prompt is too long|maximum number of tokens/i;
const NETWORK_CODES = ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT"];

const failure = (code: LlmErrorCode): LlmFailure => ({
  code,
  message: LLM_ERROR_MESSAGES[code],
});

const mentions = (error: APICallError, pattern: RegExp): boolean =>
  pattern.test(error.message) || pattern.test(error.responseBody ?? "");

const codeForApiError = (error: APICallError): LlmErrorCode | undefined => {
  const status = error.statusCode;
  if (status === 429) return "rate_limit";
  if (status === 401 || status === 403) return "invalid_key";
  if (status === 404) return "model_unavailable";
  if (status === 400 && mentions(error, API_KEY_PATTERN)) return "invalid_key";
  if (status === 413 || (status === 400 && mentions(error, CONTEXT_PATTERN))) {
    return "context_too_long";
  }
  if (status !== undefined && status >= 500) return "provider_unavailable";
  return undefined;
};

export const toLlmFailure = (error: unknown): LlmFailure => {
  const e = RetryError.isInstance(error) ? error.lastError : error;

  if (e instanceof ModelUnavailableError || NoSuchModelError.isInstance(e)) {
    return failure("model_unavailable");
  }
  if (APICallError.isInstance(e)) {
    const code = codeForApiError(e);
    if (code) return failure(code);
  }
  if (e instanceof Error) {
    const cause = (e as { cause?: { code?: unknown } }).cause;
    if (
      e.name === "AbortError" ||
      e.name === "TimeoutError" ||
      (typeof cause?.code === "string" && NETWORK_CODES.includes(cause.code))
    ) {
      return failure("provider_unavailable");
    }
  }
  return failure("unknown");
};
