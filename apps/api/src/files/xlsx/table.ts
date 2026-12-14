import type { WorkbookQuery } from "@central-agentes/contracts";
import { transform } from "../documents.js";
import {
  address,
  bounds,
  check,
  type Item,
  type OutputSheet,
  type Sheet,
  type Snapshot,
  type Value,
} from "./model.js";

function display(item?: Item) {
  const v = item?.value;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && item?.format && /^0{2,}$/.test(item.format))
    return String(v).padStart(item.format.length, "0");
  return String(v ?? "");
}
export function overview(book: Snapshot) {
  const lines = book.sheets.map((sheet) => {
    const first = sheet.cells[0]?.row;
    const headers = sheet.cells
      .filter((c) => c.row === first)
      .slice(0, 16)
      .map((c) => display(c).slice(0, 40));
    return `${sheet.name} · ${sheet.range ?? "vazia"}${sheet.hidden ? " (há linhas ou colunas ocultas)" : ""} · primeira linha física ${first ?? "vazia"} · ${JSON.stringify(headers)}`;
  });
  if (book.hidden) lines.push(`Abas ocultas omitidas: ${book.hidden}`);
  if (book.restriction) lines.push(`Somente leitura: ${book.restriction}`);
  return lines.join("\n");
}

export function chooseSheet(book: Snapshot, name?: string) {
  if (name) {
    const sheet = book.sheets.find(
      (s) => s.name.toLowerCase() === name.toLowerCase(),
    );
    check(sheet, "Aba indisponível. Use o nome exato de uma aba visível.");
    return sheet;
  }
  const usable = book.sheets.filter((s) => s.range);
  check(usable.length === 1, "Confirme a aba desejada antes de continuar.");
  return usable[0];
}

export function region(sheet: Sheet, q: WorkbookQuery) {
  const range = q.range ?? sheet.range;
  check(range, "Aba vazia.");
  const { a, b } = bounds(range);
  const header = q.headerRow ?? a.row;
  check(
    header >= a.row && header <= b.row,
    "O cabeçalho deve estar dentro do intervalo.",
  );
  const grid = new Map<number, Map<number, Item>>();
  const notes: string[] = [];
  if (sheet.hidden && !q.range)
    notes.push(
      "Há linhas ou colunas ocultas. Informe um intervalo explícito para incluir todos os valores da área.",
    );
  for (const cell of sheet.cells) {
    if (
      cell.row < header ||
      cell.row > b.row ||
      cell.col < a.col ||
      cell.col > b.col
    )
      continue;
    let row = grid.get(cell.row);
    if (!row) {
      row = new Map();
      grid.set(cell.row, row);
    }
    row.set(cell.col, cell);
  }
  const items: (Item | undefined)[][] = [];
  const positions: string[] = [];
  for (let r = header; r <= b.row; r++) {
    const row = grid.get(r);
    if (!row && r !== header) continue;
    const cells = Array.from({ length: b.col - a.col + 1 }, (_, i) =>
      row?.get(a.col + i),
    );
    cells.forEach((cell, i) => {
      const reason =
        cell?.issue ??
        (cell?.value == null || cell.value === "" ? "vazio" : undefined);
      if (reason)
        notes.push(`${sheet.name}!${address(r, a.col + i)}: ${reason}`);
    });
    items.push(cells);
    positions.push(String(r));
  }
  const rows = items.map((row) => row.map(display));
  const warning =
    notes.slice(0, 8).join("\n") +
    (notes.length > 8 ? `\nMais ${notes.length - 8} ocorrências.` : "");
  const preview = () =>
    rows
      .slice(0, 12)
      .map((row, i) => `Linha ${positions[i]}: ${JSON.stringify(row)}`)
      .join("\n");
  function validateCell(r: number, c: number) {
    const item = items[r][c];
    const id = `${sheet.name}!${address(Number(positions[r]), a.col + c)}`;
    check(
      !item?.issue,
      `${id}: ${item?.issue}. Cálculo ou exportação interrompido.`,
    );
  }
  function query() {
    check(
      !sheet.hidden || q.range,
      "Confirme um intervalo explícito que inclua os dados ocultos.",
    );
    check(
      rows[0].every((h) => h.trim()) &&
        new Set(rows[0]).size === rows[0].length,
      "Cabeçalho incompleto ou repetido. Escolha a linha e o intervalo da tabela.",
    );
    for (const i of rows[0].keys()) validateCell(0, i);
    if (
      !q.range &&
      rows
        .slice(1)
        .some(
          (row) =>
            row.every((v, i) => v === rows[0][i]) ||
            /^(total( geral)?|subtotal)$/i.test(row[0].trim()),
        )
    )
      check(
        false,
        "Possíveis totais ou tabelas repetidas. Indique o intervalo exato sem subtotais.",
      );
    return transform(rows, q, positions, validateCell);
  }
  function output(
    result: ReturnType<typeof transform>,
    name: string,
  ): OutputSheet {
    const [headers, ...body] = result.rows;
    const byName = new Map(rows[0].map((name, index) => [name, index]));
    const formats = headers.map((h) => {
      const index = byName.get(h === "Total" && q.sum ? q.sum : h) ?? -1;
      return (
        items.slice(1).find((row) => row[index]?.format)?.[index]?.format ??
        "General"
      );
    });
    const values = body.map((row, r) =>
      row.map((v, c) => {
        const pos = result.sourceRows[r];
        if (pos !== undefined) {
          const col = result.sourceColumns[c];
          validateCell(pos, col);
          return items[pos][col]?.value ?? null;
        }
        return headers[c] === q.groupBy ? v : asNumber(v);
      }),
    );
    return { name, headers, rows: values, formats };
  }
  return {
    range,
    header,
    warning,
    preview,
    query,
    rows,
    output,
    positions,
    validateCell,
  };
}
function asNumber(v: string): Value {
  if (!/^-?(0|[1-9]\d*)([.,]\d+)?$/.test(v) || v.replace(/\D/g, "").length > 15)
    return v;
  return Number(v.replace(",", "."));
}
export function exportTable(rows: string[][], name: string): OutputSheet {
  const [headers, ...body] = rows;
  return {
    headers,
    name,
    rows: body.map((row) => row.map((v) => (v === "" ? null : asNumber(v)))),
    formats: headers.map((h) =>
      /_brl$/i.test(h) ? '"R$" #,##0.00' : "General",
    ),
  };
}
