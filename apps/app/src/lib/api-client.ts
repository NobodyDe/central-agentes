import type { z } from "zod";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let message = `Erro ${response.status}`;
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
