import { describe, expect, it } from "vitest";
import {
  AGENT_DEPARTMENT_LABELS,
  AGENT_DEPARTMENTS,
  AGENT_INSTRUCTIONS_MAX,
  createAgentSchema,
  updateAgentSchema,
} from "./agents.js";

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

  it("aceita diretoria válida ou null e rejeita inválida", () => {
    expect(AGENT_DEPARTMENTS).toEqual([
      "corporativo",
      "comercial",
      "projetos",
      "gerenciamento",
    ]);
    for (const dept of AGENT_DEPARTMENTS) {
      expect(AGENT_DEPARTMENT_LABELS[dept]).toBeTruthy();
      expect(
        createAgentSchema.parse({
          name: "Bot",
          modelId: "groq:x",
          department: dept,
        }).department,
      ).toBe(dept);
    }
    expect(
      createAgentSchema.parse({
        name: "Bot",
        modelId: "groq:x",
        department: null,
      }).department,
    ).toBeNull();
    expect(
      createAgentSchema.safeParse({
        name: "Bot",
        modelId: "groq:x",
        department: "inexistente",
      }).success,
    ).toBe(false);
  });

  it("aceita avatar local, URL https e null, rejeitando protocolo inseguro", () => {
    expect(
      createAgentSchema.safeParse({
        name: "Bot",
        modelId: "groq:x",
        avatarUrl: "/assets/agents/raposa.png",
      }).success,
    ).toBe(true);
    expect(
      createAgentSchema.safeParse({
        name: "Bot",
        modelId: "groq:x",
        avatarUrl: "https://blob.example.com/agents/raposa.png",
      }).success,
    ).toBe(true);
    expect(
      createAgentSchema.safeParse({
        name: "Bot",
        modelId: "groq:x",
        avatarUrl: null,
      }).success,
    ).toBe(true);
    expect(
      createAgentSchema.safeParse({
        name: "Bot",
        modelId: "groq:x",
        avatarUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
  it("apara as instruções e rejeita mais de 4000 caracteres", () => {
    const base = { name: "Bot", modelId: "groq:x" };
    expect(
      createAgentSchema.parse({ ...base, instructions: "  ## Função  " })
        .instructions,
    ).toBe("## Função");
    expect(
      createAgentSchema.safeParse({
        ...base,
        instructions: "a".repeat(AGENT_INSTRUCTIONS_MAX),
      }).success,
    ).toBe(true);
    expect(
      createAgentSchema.safeParse({
        ...base,
        instructions: "a".repeat(AGENT_INSTRUCTIONS_MAX + 1),
      }).success,
    ).toBe(false);
  });
});

describe("updateAgentSchema", () => {
  it("update aceita só o modelo ou limpeza de diretoria/avatar", () => {
    expect(() => updateAgentSchema.parse({ modelId: "groq:x" })).not.toThrow();
    expect(
      updateAgentSchema.parse({ department: null, avatarUrl: null }),
    ).toEqual({ department: null, avatarUrl: null });
  });
});
