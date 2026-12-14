import { MAX_FILE_BYTES, type TableQuery } from "@central-agentes/contracts";
import { BadRequestException } from "@nestjs/common";
import { stringify } from "csv-stringify/sync";
import { inspectCsv } from "./csv-inspection.js";

export type Document = {
  name: string;
  text: string;
  rows?: string[][];
  delimiter?: string;
};
const invalid = (reason: string): never => {
  throw new BadRequestException(reason);
};

export function validateUpload(name: string, bytes: Uint8Array): Document {
  if (
    !/^([^/\\:*?"<>|]+)\.(txt|md|csv)$/i.test(name) ||
    name.length > 150 ||
    /\p{Cc}/u.test(name)
  )
    invalid("Escolha um arquivo .txt, .md ou .csv com nome válido.");
  if ((!bytes.length && !/\.csv$/i.test(name)) || bytes.length > MAX_FILE_BYTES)
    invalid("Envie um arquivo com conteúdo de até 5 MiB.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return invalid("Salve o arquivo em UTF-8.");
  }
  if (
    (!text.trim() && !/\.csv$/i.test(name)) ||
    /\p{Cc}/u.test(text.replace(/[\r\n\t]/g, "")) ||
    text.startsWith("%PDF-")
  )
    invalid("O arquivo deve conter texto válido.");
  if (!/\.csv$/i.test(name)) {
    if (text.split(/\r\n?|\n/, 100001).length > 100000)
      invalid("Limite de 100 mil linhas.");
    return { name, text };
  }
  return { name, text };
}

export function decode(name: string, bytes: Uint8Array): Document {
  const doc = validateUpload(name, bytes);
  if (!/\.csv$/i.test(name)) return doc;
  const report = inspectCsv(doc.text);
  if (report.blocked || report.rejected) invalid(report.summary());
  return { ...doc, rows: report.rows, delimiter: report.delimiter };
}

const numeric = /^[+-]?\d{1,15}([,.]\d{1,2})?$/;
function cents(value: string) {
  const [whole, fraction = ""] = value.replace(/^[+-]/, "").split(/[,.]/);
  return (
    (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) *
    (value.startsWith("-") ? -1n : 1n)
  );
}
function money(value: bigint) {
  const digits = (value < 0n ? -value : value).toString().padStart(3, "0");
  return `${(value < 0n ? "-" : "") + digits.slice(0, -2)},${digits.slice(-2)}`;
}

export function transform(
  rows: string[][],
  query: TableQuery,
  locations?: string[],
  checkCell?: (row: number, column: number) => void,
) {
  let [headers, ...data] = rows;
  function index(name: string) {
    const i = headers.indexOf(name);
    if (i < 0)
      invalid(
        `Coluna inexistente. Use os nomes exatos: ${JSON.stringify(headers).slice(0, 300)}.`,
      );
    return i;
  }
  const positions = new Map(
    data.map((row, i) => [row, locations?.[i + 1] ?? String(i + 2)]),
  );
  const indicesByRow = new Map(data.map((row, i) => [row, i + 1]));
  function verify(row: string[], i: number) {
    const position = indicesByRow.get(row);
    if (position !== undefined) checkCell?.(position, i);
  }
  function amount(row: string[], i: number) {
    verify(row, i);
    const value = row[i].trim();
    if (!numeric.test(value))
      invalid(
        `Soma cancelada. Linha ${positions.get(row)}, coluna ${headers[i].slice(0, 60)}: valor ausente ou inválido. Use até duas casas decimais sem separador de milhar.`,
      );
    return cents(value);
  }
  if (query.filter) {
    const { column, value } = query.filter;
    const i = index(column);
    data = data.filter((row) => {
      verify(row, i);
      return row[i] === value;
    });
  }
  const matched = data.length;
  if (query.groupBy && !query.sum && !query.compare)
    invalid("Informe a coluna para somar.");
  if (query.compare) {
    const { left, operator, right } = query.compare;
    if (query.sum && query.sum !== left)
      invalid("Para comparar, especifique apenas as duas colunas em compare.");
    const a = index(left),
      b = index(right);
    const matches = (x: bigint, y: bigint) =>
      ({ lt: x < y, lte: x <= y, eq: x === y, gt: x > y, gte: x >= y })[
        operator
      ];
    if (query.groupBy) {
      const group = index(query.groupBy);
      const totals = new Map<string, [bigint, bigint]>();
      for (const row of data) {
        verify(row, group);
        const key = row[group];
        const [x, y] = totals.get(key) ?? [0n, 0n];
        totals.set(key, [x + amount(row, a), y + amount(row, b)]);
      }
      headers = [query.groupBy, left, right];
      data = Array.from(totals)
        .filter(([, pair]) => matches(...pair))
        .map(([key, [x, y]]) => [key, money(x), money(y)]);
    } else data = data.filter((row) => matches(amount(row, a), amount(row, b)));
  } else if (query.sum) {
    const i = index(query.sum);
    const group = query.groupBy ? index(query.groupBy) : undefined;
    const totals = new Map<string, bigint>();
    for (const row of data) {
      if (group !== undefined) verify(row, group);
      const key = group === undefined ? "" : row[group];
      totals.set(key, (totals.get(key) ?? 0n) + amount(row, i));
    }
    headers = query.groupBy ? [query.groupBy, "Total"] : ["Total"];
    data = Array.from(totals, ([key, value]) =>
      group === undefined ? [money(value)] : [key, money(value)],
    );
  }
  function resultIndex(name: string) {
    if (
      query.sum &&
      !query.compare &&
      !headers.includes(name) &&
      (name === query.sum ||
        /^total(?:_| |$)/i.test(name) ||
        name.toLowerCase() === `${query.sum}_total`.toLowerCase())
    )
      return headers.indexOf("Total");
    return index(name);
  }
  if (query.orderBy) {
    const i = resultIndex(query.orderBy);
    for (const row of data) verify(row, i);
    const numbers = data.every((row) => numeric.test(row[i]));
    const collator = new Intl.Collator("pt-BR", { numeric: true });
    data.sort(
      (a, b) =>
        (query.descending ? -1 : 1) *
        (numbers
          ? Number(cents(a[i]) - cents(b[i]))
          : collator.compare(a[i], b[i])),
    );
  }
  const sourceRows = data.map((row) => indicesByRow.get(row));
  let sourceColumns = headers.map((_, i) => i);
  if (query.columns) {
    const columns = query.columns;
    if (new Set(columns).size !== columns.length) invalid("Colunas repetidas.");
    const indices = columns.map(resultIndex);
    sourceColumns = indices;
    data = data.map((row) => indices.map((i) => row[i]));
    headers = indices.map((i) => headers[i]);
  }
  return { matched, rows: [headers, ...data], sourceRows, sourceColumns };
}

export function csv(rows: string[][], delimiter = ";") {
  return stringify(
    rows.map((row) =>
      row.map((v) =>
        /^\s*[=+@-]|^[\t\r\n]/.test(v) && !/^-\d+([.,]\d+)?$/.test(v)
          ? `'${v}`
          : v,
      ),
    ),
    { delimiter, bom: true, record_delimiter: "windows" },
  );
}
