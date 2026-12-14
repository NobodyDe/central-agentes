import { describe, expect, it } from "vitest";
import { inspectCsv } from "./csv-inspection.js";
import { csv, decode, transform, validateUpload } from "./documents.js";

describe("arquivos", () => {
  it("aceita CSV incompleto sem deslocar colunas e aponta linhas físicas", () => {
    const { text } = validateUpload(
      "teste.csv",
      Buffer.from(
        'mes,canal,valor\r\n\r\n01,"a\r\nb",10\r\n02,11\r\n03,,15\r\n04,13',
      ),
    );
    const report = inspectCsv(text);
    expect(report.issues.map((i) => [i.line, i.kind])).toEqual([
      ["5", "width"],
      ["6", "empty"],
      ["7", "width"],
    ]);
    expect(report.rows).toHaveLength(3);
    expect(report.locations).toEqual(["1", "3–4", "6"]);
    expect(inspectCsv('a,b\n1,2\n3,"ab\n4,5').summary()).toContain(
      "Linha 3: Aspas não fechadas",
    );
    for (const content of ["", "a,a\n1,2", "a,b;c\n1,2;3"])
      expect(inspectCsv(content).blocked).toBe(true);
  });
  it("compara somas mensais após agrupar e aceita filtro por departamento", () => {
    const report = inspectCsv(
      "mes,depto,venda,meta\n01,A,8,10\n01,B,12,9\n02,A,5,10\n02,B,11,8",
    );
    const compare = { left: "venda", operator: "lt" as const, right: "meta" };
    expect(
      transform(report.rows, { groupBy: "mes", compare }).rows.slice(1),
    ).toEqual([["02", "16,00", "18,00"]]);
    expect(
      transform(report.rows, {
        compare,
        filter: { column: "depto", value: "A" },
      }).rows,
    ).toHaveLength(3);
    expect(() =>
      transform(
        [
          ["venda", "meta"],
          ["5", ""],
        ],
        { compare },
        ["1", "35"],
      ),
    ).toThrow("Linha 35, coluna meta");
  });
  it("soma todas as linhas por grupo, preserva códigos e protege fórmulas", () => {
    const doc = decode(
      "lojas.csv",
      Buffer.from(
        '\uFEFFLoja;Valor;Nota\r\n001;0,10;"a;\nb"\r\n001;-0,05;=A1\r\n' +
          "002;0,20;ok\r\n".repeat(120),
      ),
    );
    const rows = doc.rows ?? [];
    expect(rows[1]).toEqual(["001", "0,10", "a;\nb"]);
    expect(
      transform(rows, {
        groupBy: "Loja",
        sum: "Valor",
        orderBy: "Total",
        descending: true,
      }).rows,
    ).toEqual([
      ["Loja", "Total"],
      ["002", "24,00"],
      ["001", "0,05"],
    ]);
    expect(csv(rows)).toContain("001;-0,05;'=A1");
    expect(
      transform(rows, {
        filter: { column: "Loja", value: "002" },
        columns: ["Valor"],
      }).matched,
    ).toBe(120);
  });
  it("indica a linha incompleta e aceita campo vazio sem deslocar o valor", () => {
    const header = "mes,canal,valor\n09,Parceiros,100\n";
    expect(() => decode("a.csv", Buffer.from(`${header}10,200`))).toThrow(
      "Linha 3: O cabeçalho tem 3 colunas e a linha tem 2",
    );
    const doc = decode("a.csv", Buffer.from(`${header}10,,200`));
    expect(doc.rows?.[2]).toEqual(["10", "", "200"]);
  });
  it("recusa números ambíguos, CSV irregular e conteúdo binário", () => {
    expect(() => transform([["Preço"], ["1.234"]], { sum: "Preço" })).toThrow(
      "Soma cancelada",
    );
    expect(() => decode("a.csv", Buffer.from("a,b\n1,2,3"))).toThrow();
    expect(() => decode("a.txt", Buffer.from([255]))).toThrow();
  });
});
