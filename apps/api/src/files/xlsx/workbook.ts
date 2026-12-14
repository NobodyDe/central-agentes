import { isDeepStrictEqual } from "node:util";
import type { WorkbookEdit, WorkbookSheet } from "@central-agentes/contracts";
import Excel from "exceljs";
import {
  address,
  check,
  type Item,
  type Job,
  MAX_CELLS,
  type OutputSheet,
  point,
  type Sheet,
  type Snapshot,
} from "./model.ts";
import { validatePackage } from "./package.ts";

function cellContent(cell: Excel.Cell): Pick<Item, "value" | "issue"> {
  const value = cell.value;
  if (value === null || value === undefined) return { value: null };
  if (typeof value !== "object" || value instanceof Date) return { value };
  if ("formula" in value || "sharedFormula" in value) {
    const saved = value.result;
    return {
      value:
        saved !== undefined &&
        (!(typeof saved === "object") || saved instanceof Date)
          ? saved
          : null,
      issue: "fórmula sem recálculo, resultado salvo pode estar desatualizado",
    };
  }
  if ("error" in value) return { value: null, issue: `erro ${value.error}` };
  return { value: cell.text };
}
function snapshot(book: Excel.Workbook, restriction: string): Snapshot {
  const sheets: Sheet[] = [];
  let hidden = 0;
  for (const ws of book.worksheets) {
    if (ws.state === "hidden" || ws.state === "veryHidden") {
      hidden++;
      continue;
    }
    const cells: Item[] = [];
    let minR = Infinity,
      minC = Infinity,
      maxR = 0,
      maxC = 0;
    let concealed = false;
    ws.eachRow((row, r) =>
      row.eachCell((cell, c) => {
        if (cell.type === Excel.ValueType.Merge) return;
        if (row.hidden || ws.getColumn(c).hidden) concealed = true;
        cells.push({
          row: r,
          col: c,
          format: cell.numFmt,
          ...cellContent(cell),
        });
        minR = Math.min(r, minR);
        minC = Math.min(c, minC);
        maxR = Math.max(r, maxR);
        maxC = Math.max(c, maxC);
      }),
    );
    if (concealed) restriction ||= "linhas ou colunas ocultas";
    sheets.push({
      name: ws.name,
      cells,
      hidden: concealed,
      range: maxR ? `${address(minR, minC)}:${address(maxR, maxC)}` : undefined,
    });
  }
  return { sheets, hidden, restriction: restriction || undefined };
}
async function open(bytes: Uint8Array) {
  const buffer = Buffer.from(bytes);
  const { sheets, restriction } = await validatePackage(buffer);
  const book = new Excel.Workbook();
  await book.xlsx.load(new Uint8Array(buffer).buffer);
  check(
    book.worksheets.length === sheets,
    "Não foi possível validar todas as abas.",
  );
  return { book, view: snapshot(book, restriction) };
}
const formats = {
  date: "yyyy-mm-dd",
  currency: '"R$" #,##0.00',
  percent: "0.00%",
  text: "@",
  number: "General",
  boolean: "General",
};
function dateOf(raw: unknown) {
  check(
    typeof raw === "string" && /^\d{4}-\d\d-\d\d$/.test(raw),
    "Use data AAAA-MM-DD.",
  );
  const date = new Date(`${raw}T00:00:00Z`);
  check(
    Number.isFinite(+date) && date.toISOString().startsWith(raw),
    "Data inválida.",
  );
  return date;
}
function inputSheet({ name, columns, rows = [] }: WorkbookSheet): OutputSheet {
  return {
    name,
    headers: columns.map((c) => c.name),
    formats: columns.map((c) => formats[c.type]),
    rows: rows.map((row) => {
      check(
        row.length === columns.length,
        "Quantidade de valores diferente do cabeçalho.",
      );
      return row.map((v, i) => {
        if (v === null) return null;
        const type = columns[i].type;
        if (type === "date") return dateOf(v);
        check(
          typeof v ===
            (type === "text"
              ? "string"
              : type === "boolean"
                ? "boolean"
                : "number"),
          `Tipo de valor incompatível com a coluna ${columns[i].name}`,
        );
        return v;
      });
    }),
  };
}
function append(
  book: Excel.Workbook,
  { name, headers, rows, formats }: OutputSheet,
) {
  check(
    name.trim() &&
      name.length <= 31 &&
      !/[\\/:?*[\]]|^'|'$|\p{Cc}/u.test(name) &&
      !book.worksheets.some((s) => s.name.toLowerCase() === name.toLowerCase()),
    "Nome de aba inválido ou repetido.",
  );
  check(
    headers.length > 0 &&
      headers.length <= 16384 &&
      new Set(headers).size === headers.length &&
      headers.every((h) => h.trim()),
    "Use cabeçalhos únicos e preenchidos.",
  );
  check(
    (rows.length + 1) * headers.length <= MAX_CELLS,
    "Limite de 50 mil células.",
  );
  const ws = book.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  for (const [i, h] of headers.entries()) {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(
      45,
      Math.max(
        14,
        h.length + 4,
        ...rows.slice(0, 100).map((row) => String(row[i] ?? "").length + 3),
      ),
    );
    if (formats?.[i]) col.numFmt = formats[i];
  }
  const header = ws.addRow(headers);
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF164E63" },
    };
    c.numFmt = "General";
  });
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: rows.length + 1, column: headers.length },
  };
  for (const row of rows) {
    check(row.length === headers.length, "Linha com largura inválida.");
    ws.addRow(row);
  }
}
function edit(book: Excel.Workbook, input: WorkbookEdit) {
  const notes: string[] = [];
  const targets = new Set<string>();
  for (const change of input.changes ?? []) {
    const sheet = book.getWorksheet(change.sheet);
    check(sheet, "Aba inexistente. Confira o nome exato.");
    const { row, col } = point(change.address);
    const id = `${sheet.name}!${address(row, col)}`;
    check(!targets.has(id), `Célula repetida: ${id}`);
    targets.add(id);
    const cell = sheet.getCell(row, col);
    const before = cell.value;
    const value = change.value;
    if (before !== null && value !== null && !(before instanceof Date))
      check(typeof before === typeof value, `Preserve o tipo de ${id}`);
    cell.value =
      before instanceof Date && value !== null ? dateOf(value) : value;
    const label = (v: Excel.CellValue) =>
      v instanceof Date
        ? v.toISOString().slice(0, 10)
        : String(v ?? "(vazio)").slice(0, 70);
    notes.push(`${id}: ${label(before)} → ${label(cell.value)}`);
  }
  if (input.addSheet) {
    append(book, inputSheet(input.addSheet));
    notes.push(`Aba criada: ${input.addSheet.name}`);
  }
  check(notes.length, "Indique uma alteração ou nova aba.");
  return notes;
}
function signature(book: Excel.Workbook) {
  return book.worksheets.map((sheet) => {
    const cells: unknown[] = [];
    sheet.eachRow((row, r) =>
      row.eachCell((cell, c) => {
        check(
          cell.text.length <= 32767,
          "Célula excede o limite de texto do Excel.",
        );
        cells.push([
          r,
          c,
          cell.value,
          cell.numFmt ?? "General",
          cell.font?.bold ?? false,
          cell.font?.italic ?? false,
          cell.font?.color?.argb,
          cell.fill?.type === "pattern" ? cell.fill.fgColor?.argb : undefined,
        ]);
      }),
    );
    return [sheet.name, cells];
  });
}
export async function processWorkbook(job: Job) {
  if (job.kind === "inspect") return (await open(job.bytes)).view;
  let book = new Excel.Workbook();
  let changes: string[] = [];
  if (job.kind === "edit") {
    const opened = await open(job.bytes);
    check(
      !opened.view.restriction,
      `Edição bloqueada por ${opened.view.restriction}. Ofereça uma nova planilha apenas com valores.`,
    );
    book = opened.book;
    changes = edit(book, job.edit);
  } else {
    const sheets =
      job.kind === "create" ? job.sheets.map(inputSheet) : job.sheets;
    check(
      sheets.reduce((n, s) => n + s.headers.length * (s.rows.length + 1), 0) <=
        MAX_CELLS,
      "Máximo de 50 mil células por arquivo.",
    );
    for (const sheet of sheets) append(book, sheet);
  }
  check(
    book.worksheets.length > 0 && book.worksheets.length <= 10,
    "Use de 1 a 10 abas.",
  );
  const expected = signature(book);
  const bytes = new Uint8Array(await book.xlsx.writeBuffer());
  const restored = await open(bytes);
  check(
    isDeepStrictEqual(expected, signature(restored.book)),
    "A cópia não preservou os valores ou formatos. Nenhum arquivo foi publicado.",
  );
  return { bytes, changes };
}
