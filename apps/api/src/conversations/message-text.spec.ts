import { describe, expect, it } from "vitest";
import { previewOf, textOf, titleFrom } from "./message-text.js";

describe("message-text", () => {
  it("titleFrom colapsa espaços e apara", () => {
    expect(titleFrom("  Olá   mundo ")).toBe("Olá mundo");
  });

  it("titleFrom corta em 60 caracteres com reticências", () => {
    const title = titleFrom("a".repeat(80));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });

  it("previewOf devolve null sem texto", () => {
    expect(previewOf([{ type: "step-start" }])).toBeNull();
  });

  it("previewOf corta em 120 caracteres", () => {
    const preview = previewOf([{ type: "text", text: "b".repeat(200) }]);
    expect(preview).toHaveLength(120);
    expect(preview?.endsWith("…")).toBe(true);
  });

  it("textOf junta só as partes de texto", () => {
    expect(
      textOf([
        { type: "text", text: "a" },
        { type: "step-start" },
        { type: "text", text: "b" },
      ]),
    ).toBe("ab");
  });
});
