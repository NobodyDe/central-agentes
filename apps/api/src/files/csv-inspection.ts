import { CsvError, parse } from "csv-parse/sync";

type Issue = {
  kind: "width" | "empty" | "blocked";
  line: string;
  reason: string;
};
export function inspectCsv(text: string) {
  const issues: Issue[] = [];
  const rows: string[][] = [];
  const locations: string[] = [];
  const samples: string[] = [];
  let rejected = 0;
  let blocked = false;
  let next = 1;
  let delimiter = ";";
  function stop(reason: string, line = String(next)) {
    blocked = true;
    issues.push({ kind: "blocked", line, reason });
  }
  function summary(offset = 0, count = 10) {
    const details = issues
      .slice(offset, offset + Math.min(count, 10))
      .map((i) => `Linha ${i.line}: ${i.reason}`);
    const omitted = issues.length - offset - details.length;
    return [
      blocked
        ? "Leitura incompleta. Não calcule totais."
        : rejected
          ? "Cobertura parcial. Não apresente totais definitivos."
          : "",
      `${Math.max(0, rows.length - 1)} registros alinhados, ${rejected} desalinhados. ${issues.length} ocorrências.`,
      ...details,
      omitted > 0 ? `Mais ${omitted} ocorrências.` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  const result = () => ({
    rows,
    locations,
    delimiter,
    blocked,
    rejected,
    issues,
    samples,
    summary,
  });
  if (!text.trim()) {
    stop("Arquivo vazio. Inclua o cabeçalho e os dados.");
    return result();
  }
  const candidates = [",", ";"].filter((separator) => {
    try {
      return (
        parse(text, {
          delimiter: separator,
          to: 1,
          skip_empty_lines: true,
          cast: (v: string, ctx) => {
            if (ctx.index >= 50000) throw new Error();
            return v;
          },
        })[0]?.length > 1
      );
    } catch {
      return false;
    }
  });
  if (candidates.length > 1) {
    stop(
      "Delimitador ambíguo. Confirme vírgula ou ponto e vírgula e coloque os campos que contêm separadores entre aspas.",
    );
    return result();
  }
  delimiter = candidates[0] ?? ";";
  let cells = 0;
  // O contador de linhas do parser varia com CRLF dentro de aspas.
  // info.bytes aponta para o fim físico do registro, inclusive o separador.
  const bytes = Buffer.from(text);
  let offset = 0;
  function skipBlank() {
    while (bytes[offset] === 10 || bytes[offset] === 13) {
      if (bytes[offset] === 13 && bytes[offset + 1] === 10) offset++;
      next++;
      offset++;
    }
  }
  skipBlank();
  try {
    parse(text, {
      delimiter,
      relax_column_count: true,
      skip_empty_lines: true,
      cast: (v: string) => {
        if (++cells > 50000) throw new RangeError();
        return v;
      },
      on_record: (record: string[], info) => {
        const raw = bytes.toString("utf8", offset, info.bytes);
        const start = next;
        next += raw.match(/\r\n?|\n/g)?.length ?? 0;
        const end = next - Number(/[\r\n]$/.test(raw));
        const line = start === end ? String(start) : `${start}–${end}`;
        offset = info.bytes;
        skipBlank();
        const header = rows[0];
        if (!header) {
          if (
            record.some((h) => !h.trim()) ||
            new Set(record).size !== record.length
          ) {
            stop(
              "Cabeçalho com nomes vazios ou repetidos. Use nomes únicos.",
              line,
            );
            throw new Error();
          }
        } else if (record.length !== header.length) {
          rejected++;
          issues.push({
            kind: "width",
            line,
            reason: `O cabeçalho tem ${header.length} colunas e a linha tem ${record.length}. Confira os separadores.`,
          });
          if (samples.length < 3)
            samples.push(
              `Linha ${line} sem mapeamento: ${raw.slice(0, 180).trim()}`,
            );
          return null;
        } else {
          record.forEach((v, i) => {
            if (!v.trim())
              issues.push({
                kind: "empty",
                line,
                reason: `Campo vazio na coluna ${i + 1} (${header[i].slice(0, 60)}).`,
              });
          });
        }
        rows.push(record);
        locations.push(line);
        return null;
      },
    });
  } catch (error) {
    if (!blocked)
      stop(
        error instanceof RangeError
          ? "Limite de 50 mil células excedido. Divida o CSV."
          : error instanceof CsvError && error.code === "CSV_QUOTE_NOT_CLOSED"
            ? "Aspas não fechadas. O restante não foi verificado."
            : "Confira as aspas e o delimitador. O restante não foi verificado.",
      );
  }
  return result();
}
