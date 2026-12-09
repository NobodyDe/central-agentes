import { APICallError, RetryError } from "ai";
import { describe, expect, it } from "vitest";
import {
  LLM_ERROR_MESSAGES,
  type LlmErrorCode,
  ModelUnavailableError,
  toLlmFailure,
} from "./llm-errors.js";

const apiError = (statusCode: number, message = "falha", responseBody = "") =>
  new APICallError({
    message,
    url: "https://x",
    requestBodyValues: {},
    statusCode,
    responseBody,
  });

const cases: [string, unknown, LlmErrorCode][] = [
  ["429", apiError(429), "rate_limit"],
  ["401", apiError(401), "invalid_key"],
  ["403", apiError(403), "invalid_key"],
  ["404", apiError(404), "model_unavailable"],
  [
    "400 com chave inválida na mensagem (Gemini)",
    apiError(400, "API key not valid. Please pass a valid API key."),
    "invalid_key",
  ],
  [
    "400 com chave inválida só no corpo",
    apiError(
      400,
      "Bad Request",
      '{"error":{"code":400,"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}',
    ),
    "invalid_key",
  ],
  [
    "400 com contexto estourado",
    apiError(400, "maximum context length exceeded"),
    "context_too_long",
  ],
  [
    "400 com contexto estourado só no corpo",
    apiError(
      400,
      "Bad Request",
      '{"error":{"code":"context_length_exceeded"}}',
    ),
    "context_too_long",
  ],
  [
    "400 com contexto estourado (Gemini)",
    apiError(
      400,
      "The input token count (1200000) exceeds the maximum number of tokens allowed (1048576).",
    ),
    "context_too_long",
  ],
  [
    "400 que cita chave e contexto: vale a chave",
    apiError(
      400,
      "API key not valid. The request exceeds the maximum number of tokens allowed.",
    ),
    "invalid_key",
  ],
  [
    "400 que só cita a palavra context",
    apiError(400, "invalid value for field 'context'"),
    "unknown",
  ],
  ["503", apiError(503), "provider_unavailable"],
  [
    "RetryError com último erro 429",
    new RetryError({
      message: "falhou",
      reason: "maxRetriesExceeded",
      errors: [apiError(429)],
    }),
    "rate_limit",
  ],
  [
    "ModelUnavailableError",
    new ModelUnavailableError("x:y"),
    "model_unavailable",
  ],
  ["Error genérico", new Error("boom"), "unknown"],
];

describe("toLlmFailure", () => {
  it.each(cases)("%s", (_nome, error, code) => {
    const failure = toLlmFailure(error);
    expect(failure.code).toBe(code);
    expect(failure.message).toBe(LLM_ERROR_MESSAGES[code]);
  });

  it("não vaza o texto do erro original", () => {
    const secret = "segredo-do-provedor-123";
    for (const error of [
      apiError(429, secret, secret),
      apiError(500, secret),
      new Error(secret),
    ]) {
      expect(toLlmFailure(error).message).not.toContain(secret);
    }
  });

  it("trata erro de rede e timeout como provedor indisponível", () => {
    const timeout = new Error("t");
    timeout.name = "TimeoutError";
    const refused = new Error("r", { cause: { code: "ECONNREFUSED" } });
    expect(toLlmFailure(timeout).code).toBe("provider_unavailable");
    expect(toLlmFailure(refused).code).toBe("provider_unavailable");
  });
});
