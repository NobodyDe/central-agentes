import { describe, expect, it } from "vitest";
import { createAgentSchema, updateAgentSchema } from "./agents.js";

describe("createAgentSchema", () => {
  it("apara o nome", () => {
    expect(
      createAgentSchema.parse({ name: "  Redator  ", modelId: "groq:x" }).name,
    ).toBe("Redator");
  });

  it("rejeita nome vazio e nome com 81 caracteres", () => {
    expect(
      createAgentSchema.safeParse({ name: "", modelId: "groq:x" }).success,
    ).toBe(false);
    expect(
      createAgentSchema.safeParse({ name: "a".repeat(81), modelId: "groq:x" })
        .success,
    ).toBe(false);
  });
});

describe("updateAgentSchema", () => {
  it("update aceita só o modelo", () => {
    expect(() => updateAgentSchema.parse({ modelId: "groq:x" })).not.toThrow();
  });
});
