import { describe, expect, it } from "vitest";
import { previewOf, textOf, titleFrom } from "./message-text.js";

// Metade alta de um par sem a metade baixa logo depois.
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/;

describe("message-text", () => {
  it("titleFrom colapsa espaços e apara", () => {
    expect(titleFrom("  Olá   mundo ")).toBe("Olá mundo");
  });

  it("titleFrom corta em 60 caracteres com reticências", () => {
    const title = titleFrom("a".repeat(80));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });

  it.each([
    ["emoji na posição do corte", `${"a".repeat(58)}😀😀${"b".repeat(10)}`],
    ["só emojis", "😀".repeat(80)],
  ])("titleFrom com %s: não deixa surrogate solto", (_caso, text) => {
    const title = titleFrom(text);
    expect(title).not.toMatch(LONE_SURROGATE);
    expect(() => encodeURIComponent(title)).not.toThrow();
    expect(Array.from(title)).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });

  it("titleFrom mantém texto de até 60 caracteres com emoji", () => {
    const text = "😀".repeat(60);
    expect(titleFrom(text)).toBe(text);
  });

  it("previewOf com emoji na posição do corte: não deixa surrogate solto", () => {
    const preview = previewOf([
      { type: "text", text: `${"a".repeat(118)}😀${"b".repeat(10)}` },
    ]);
    expect(preview).not.toMatch(LONE_SURROGATE);
    expect(Array.from(preview ?? "")).toHaveLength(120);
    expect(preview?.endsWith("…")).toBe(true);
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
