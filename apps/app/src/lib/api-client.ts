import type { z } from "zod";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// 4xx: o pedido em si foi recusado; repetir não resolve.
export function isClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

async function toApiError(
  response: Response,
  fallback = `Erro ${response.status}`,
): Promise<ApiError> {
  let message = fallback;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "message" in body) {
      const raw = (body as { message: unknown }).message;
      if (Array.isArray(raw)) message = raw.join("\n");
      else if (typeof raw === "string") message = raw;
    }
  } catch {
    // corpo sem JSON: mantém a mensagem padrão
  }
  return new ApiError(response.status, message);
}

const isAbort = (error: unknown, signal?: AbortSignal | null): boolean =>
  signal?.aborted === true ||
  ((error instanceof Error || error instanceof DOMException) &&
    error.name === "AbortError");

// fetch do chat: resposta de erro vira ApiError com a mensagem do Nest, em
// vez do JSON cru que o transport do AI SDK poria na mensagem.
export const chatFetch: typeof fetch = async (input, init) => {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (error) {
    // "Parar" aborta o fetch: o erro segue intacto para o useChat tratar.
    if (isAbort(error, init?.signal)) throw error;
    // Falha de rede ("Failed to fetch"): sem status, mantém "Tentar de novo".
    throw new Error(
      "Não foi possível falar com a API. Confira se ela está rodando.",
      { cause: error },
    );
  }
  if (!response.ok) {
    throw await toApiError(
      response,
      `Não foi possível enviar a mensagem (erro ${response.status}).`,
    );
  }
  return response;
};

async function parse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  if (!response.ok) throw await toApiError(response);
  return schema.parse(await response.json());
}

export async function apiGet<T>(path: string, schema: z.ZodType<T>) {
  return parse(await fetch(`/api${path}`), schema);
}

export async function apiSend<T>(
  method: "POST" | "PATCH",
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parse(response, schema);
}
