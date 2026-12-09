import { describe, expect, it } from "vitest";
import { chatRequestSchema, messageMetadataSchema } from "./chat.js";

const request = (text: string, overrides: Record<string, unknown> = {}) => ({
  message: {
    id: "abc_123",
    role: "user",
    parts: [{ type: "text", text }],
    ...overrides,
  },
  trigger: "submit-message",
});

describe("chatRequestSchema", () => {
  it("aceita mensagem de texto válida", () => {
    expect(() => chatRequestSchema.parse(request("Olá"))).not.toThrow();
  });

  it("rejeita texto só com espaços", () => {
    expect(chatRequestSchema.safeParse(request("   ")).success).toBe(false);
  });

  it("aceita 20.000 caracteres e rejeita 20.001", () => {
    expect(
      chatRequestSchema.safeParse(request("a".repeat(20_000))).success,
    ).toBe(true);
    expect(
      chatRequestSchema.safeParse(request("a".repeat(20_001))).success,
    ).toBe(false);
  });

  it("rejeita papel assistant", () => {
    expect(
      chatRequestSchema.safeParse(request("Olá", { role: "assistant" }))
        .success,
    ).toBe(false);
  });

  it("rejeita duas partes", () => {
    const parts = [
      { type: "text", text: "a" },
      { type: "text", text: "b" },
    ];
    expect(chatRequestSchema.safeParse(request("Olá", { parts })).success).toBe(
      false,
    );
  });

  it("rejeita id com espaço", () => {
    expect(
      chatRequestSchema.safeParse(request("Olá", { id: "a b" })).success,
    ).toBe(false);
  });
});

describe("messageMetadataSchema", () => {
  it("metadata aceita status e uso", () => {
    const metadata = { status: "interrompida", usage: { inputTokens: 3 } };
    expect(messageMetadataSchema.parse(metadata)).toEqual(metadata);
  });
});
