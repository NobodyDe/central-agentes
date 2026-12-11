import { describe, expect, it } from "vitest";
import { composeInstructions } from "./compose-instructions.js";

describe("composeInstructions", () => {
  it("põe as instruções do agente antes das regras da plataforma", () => {
    expect(composeInstructions("Seja breve.", "Hoje é X.")).toBe(
      "<agent_instructions>\nSeja breve.\n</agent_instructions>\n\nHoje é X.",
    );
  });

  it("omite partes vazias", () => {
    expect(composeInstructions("  ", "Hoje é X.")).toBe("Hoje é X.");
    expect(composeInstructions(null, undefined)).toBeUndefined();
  });
});
