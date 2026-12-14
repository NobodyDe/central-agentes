import Excel from "exceljs";
import { describe, expect, it } from "vitest";
import { bounds } from "./model.js";
import { runWorkbook } from "./run.js";
import { chooseSheet, region } from "./table.js";

describe("Excel no chat", () => {
  it("cria e altera uma cópia, preserva tipos e impede fórmulas vindas de texto", async () => {
    const { bytes } = await runWorkbook({
      kind: "create",
      sheets: [
        {
          name: "Vendas",
          columns: [
            { name: "Código", type: "text" },
            { name: "Data", type: "date" },
            { name: "Valor", type: "currency" },
            { name: "Nota", type: "text" },
          ],
          rows: [["001", "2025-01-31", 12.34, "=A1"]],
        },
        {
          name: "Outra",
          columns: [{ name: "Ativo", type: "boolean" }],
          rows: [[true]],
        },
      ],
    });
    const copy = await runWorkbook({
      kind: "edit",
      bytes,
      edit: {
        changes: [{ sheet: "Vendas", address: "C2", value: 50 }],
        addSheet: { name: "Nova", columns: [{ name: "Vazia", type: "text" }] },
      },
    });
    expect(copy.changes).toHaveLength(2);
    for (const [input, value, count] of [
      [bytes, 12.34, 2],
      [copy.bytes, 50, 3],
    ] as const) {
      const wb = new Excel.Workbook();
      await wb.xlsx.load(new Uint8Array(input).buffer);
      const ws = wb.worksheets[0];
      expect(wb.worksheets).toHaveLength(count);
      expect(ws.getCell("A2").value).toBe("001");
      expect(ws.getCell("B2").value).toEqual(new Date("2025-01-31"));
      expect(ws.getCell("C2").value).toBe(value);
      expect(ws.getCell("C2").numFmt).toContain("R$");
      expect(ws.getCell("D2").value).toBe("=A1");
      expect(wb.worksheets[1].getCell("A2").value).toBe(true);
    }
  }, 25000);
  it("localiza B4 e fórmulas, compara somas, omite aba oculta e bloqueia edição", async () => {
    const wb = new Excel.Workbook();
    wb.properties.date1904 = true;
    const ws = wb.addWorksheet("Vendas");
    wb.addWorksheet("Oculta", { state: "hidden" }).getCell("A1").value =
      "não enviar";
    ws.getRow(4).values = [undefined, "Mês", "Valor", "Meta", "Total", "Data"];
    ws.getRow(6).values = [
      undefined,
      "Jan",
      15,
      20,
      { formula: "C6+D6", result: 35 },
      new Date("2025-01-01"),
    ];
    ws.getRow(7).values = [undefined, "Fev", 80, 70, { formula: "C7+D7" }];
    const bytes = new Uint8Array(await wb.xlsx.writeBuffer());
    const book = await runWorkbook({ kind: "inspect", bytes });
    expect(book.hidden).toBe(1);
    expect(JSON.stringify(book)).not.toContain("não enviar");
    const sheet = chooseSheet(book);
    expect(sheet.range).toBe("B4:F7");
    const view = region(sheet, {
      groupBy: "Mês",
      compare: { left: "Valor", operator: "lt", right: "Meta" },
    });
    expect(view.preview()).toContain("2025-01-01");
    expect(view.query().rows[1]).toEqual(["Jan", "15,00", "20,00"]);
    expect(() => region(sheet, { sum: "Total" }).query()).toThrow("Vendas!E6");
    await expect(
      runWorkbook({
        kind: "edit",
        bytes,
        edit: { changes: [{ sheet: "Vendas", address: "C6", value: 2 }] },
      }),
    ).rejects.toThrow("bloqueada");
  }, 25000);
  it("recusa arquivo renomeado, área excessiva e trabalho cancelado", async () => {
    const job = { kind: "inspect", bytes: Buffer.from("não é XLSX") } as const;
    await expect(runWorkbook(job)).rejects.toThrow("XLSX");
    expect(() => bounds("A1:XFD1048576")).toThrow("50 mil");
    await expect(runWorkbook(job, AbortSignal.abort())).rejects.toThrow();
  }, 15000);
});
