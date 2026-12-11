import { describe, expect, it } from "vitest";
import { searchDigest } from "./search-digest.js";

describe("searchDigest", () => {
  it("junta os resultados das buscas numeradas e pede a resposta", () => {
    const text = searchDigest([
      {
        toolResults: [
          {
            toolName: "webSearch",
            output: {
              results: [{ title: "T1", url: "https://a.test", content: "C1" }],
            },
          },
        ],
      },
      {
        toolResults: [
          {
            toolName: "webSearch",
            output: {
              results: [{ title: "T2", url: "https://b.test", content: "C2" }],
            },
          },
        ],
      },
    ]);
    expect(text).toBe(
      "Resultados das pesquisas na web que você já fez:\n\n[1] T1\nhttps://a.test\nC1\n\n[2] T2\nhttps://b.test\nC2\n\nResponda agora à minha pergunta usando esses resultados, sem pesquisar de novo, e cite as fontes como links Markdown no formato [título](url).",
    );
  });

  it("sem resultados pede a resposta com o que o modelo sabe", () => {
    expect(searchDigest([{ toolResults: [] }])).toBe(
      "As pesquisas na web não trouxeram resultados. Responda agora à minha pergunta com o que você sabe, sem pesquisar de novo, e avise que não conseguiu confirmar na web.",
    );
  });
});
