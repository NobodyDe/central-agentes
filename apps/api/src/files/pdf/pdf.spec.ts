import { randomUUID } from "node:crypto";
import { degrees, PDFDocument, PDFName, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { fileTools } from "../file-tools.js";
import { pdfContext } from "./context.js";
import { selection } from "./model.js";
import { PdfService } from "./pdf.service.js";
import { pdfIntent } from "./pdf-tools.js";

const service = new PdfService();
async function mixed() {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("Condições de prestação de serviço.");
  doc.addPage([250, 300]).setRotation(degrees(90));
  doc.addPage().drawText("Renovação automática por doze meses.");
  return new Uint8Array(await doc.save());
}
describe("PDF no chat", () => {
  it("distingue extrair texto de copiar páginas", () => {
    expect(pdfIntent("Extraia o texto da página 3").edit).toBe(false);
    expect(pdfIntent("Extraia as páginas 3 e 1").edit).toBe(true);
  });
  it("busca sem acentos, informa páginas vazias e limita o texto", async () => {
    const bytes = await mixed();
    const doc = await service.read(bytes);
    const file = { id: randomUUID(), name: "contrato.pdf", size: bytes.length };
    const result = pdfContext(file, doc, "RENOVACAO");
    expect(result.consulted.pages).toEqual([3]);
    expect(result.message).toContain("[p. 3] Renovação");
    expect(result.consulted.warning).toContain("páginas 2");
    expect(result.consulted.partial).toBe(true);
    doc.pages[0].text = "texto ".repeat(4000);
    expect(pdfContext(file, doc).message.length).toBeLessThanOrEqual(6000);
  }, 20000);
  it("cria relatório longo e valida acentos, fonte e numeração", async () => {
    const out = await service.create(
      {
        title: "São João",
        sections: [
          {
            heading: "Previsão",
            text: "Açúcar e café a R$ 1.234,56. ".repeat(250),
          },
        ],
      },
      "base.csv",
    );
    const doc = await service.read(out.bytes);
    expect(doc.count).toBeGreaterThan(1);
    expect(doc.pages[0].text).toContain("São João");
    expect(doc.pages.at(-1)?.text).toContain("base.csv");
    expect(doc.pages.at(-1)?.text).toContain(
      `Página ${doc.count} de ${doc.count}`,
    );
  }, 30000);
  it("preserva rotação, ordem e original, inclusive sem texto", async () => {
    const bytes = await mixed(),
      before = bytes.slice();
    const copy = await service.edit(bytes, {
      operation: "extract",
      pages: "3,2",
    });
    const doc = await service.read(copy.bytes);
    expect(doc.pages[0].text).toContain("Renovação");
    expect(doc.pages[1].geometry).toContain("90");
    expect(bytes).toEqual(before);
    expect(selection(4, "2-3", "remove")).toEqual([1, 4]);
    expect(selection(3, "3,1,2", "reorder")).toEqual([3, 1, 2]);
    for (const pages of ["0", "4", "2,2", "3-2", "1-3"])
      expect(() => selection(3, pages, "remove")).toThrow();
    expect(() => selection(3, "3,1", "reorder")).toThrow();
  }, 30000);
  it("bloqueia arquivo renomeado, excesso de páginas e cópia de conteúdo assinado", async () => {
    await expect(
      service.inspect("a.pdf", Buffer.from("inválido")),
    ).rejects.toThrow("PDF");
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.catalog.set(PDFName.of("ByteRange"), PDFString.of("fixture"));
    await expect(
      service.edit(await doc.save(), { operation: "extract", pages: "1" }),
    ).rejects.toThrow("assinaturas");
    for (let i = 0; i < 50; i++) doc.addPage();
    await expect(service.inspect("a.pdf", await doc.save())).rejects.toThrow(
      "50 páginas",
    );
  }, 40000);
  it("retoma a página anterior da conversa e dispensa a leitura em perguntas independentes", async () => {
    const bytes = await mixed();
    const ref = {
      id: randomUUID(),
      name: "contrato.pdf",
      size: bytes.length,
      selected: true,
      generated: false,
    };
    let loads = 0;
    const setup = (question: string) =>
      fileTools(
        undefined,
        [ref],
        async () => {
          loads++;
          return { ...ref, bytes };
        },
        question,
        undefined,
        undefined,
        service,
        async () => 2,
      );
    const independent = await setup("Quanto é 2+2?");
    expect(independent.requiredTool()).toBeUndefined();
    expect(loads).toBe(0);
    const next = await setup("E na página seguinte?");
    expect(next.requiredTool()).toBe("readPdf");
    await next.tools.readPdf.execute?.(
      {},
      { toolCallId: "r1", messages: [], context: {} },
    );
    expect(next.consulted?.pages).toEqual([3]);
    expect(next.allowWeb("teste")).toBe(false);
    expect(loads).toBe(1);
  }, 20000);
  it("reserva o segundo passo para gerar PDF com dados de CSV", async () => {
    const bytes = Buffer.from("Loja,Valor\nA,15\nB,20");
    const source = {
      id: randomUUID(),
      name: "lojas.csv",
      size: bytes.length,
      bytes,
    };
    const turn = await fileTools(
      source,
      [],
      async () => source,
      "Gere um PDF com a soma da coluna Valor do CSV",
      undefined,
      undefined,
      service,
    );
    const options = { toolCallId: "q", messages: [], context: {} };
    expect(turn.requiredTool()).toBe("queryCsv");
    await turn.tools.queryCsv.execute?.({ sum: "Valor" }, options);
    expect(turn.results[0]).toContain("35,00");
    expect(turn.queryComplete).toBe(false);
    expect(turn.requiredTool()).toBe("createPdf");
    await turn.tools.createPdf.execute?.(
      { title: "Vendas", sections: [{ text: "Total de R$ 35,00." }] },
      options,
    );
    expect(turn.output?.sourceId).toBe(source.id);
    expect(turn.output?.name).toBe("relatorio.pdf");
  }, 20000);
});
