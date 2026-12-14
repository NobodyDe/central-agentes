import { randomUUID } from "node:crypto";
import {
  type ChatFile,
  createFileSchema,
  createWorkbookSchema,
  editTextSchema,
  editWorkbookSchema,
  fileSchema,
  type MessageMetadata,
  monthlyComparisonSchema,
  monthlyWorkbookSchema,
  readFileSchema,
  readWorkbookSchema,
  type TableQuery,
  tableSchema,
  type WorkbookQuery,
  workbookQuerySchema,
} from "@central-agentes/contracts";
import { BadRequestException } from "@nestjs/common";
import { type ToolSet, tool } from "ai";
import { inspectCsv } from "./csv-inspection.js";
import { csv, decode, transform, validateUpload } from "./documents.js";
import type { StoredFile } from "./files.repository.js";
import type { PdfService } from "./pdf/pdf.service.js";
import { isPdf, pdfIntent, pdfTools } from "./pdf/pdf-tools.js";
import {
  check,
  type Snapshot,
  WorkbookError,
  type Written,
} from "./xlsx/model.js";
import { runWorkbook } from "./xlsx/run.js";
import { chooseSheet, exportTable, overview, region } from "./xlsx/table.js";

type Reference = ChatFile & { generated: boolean; selected: boolean };
type Source = ChatFile & { bytes: Uint8Array };

const excel = (name: string) => /\.xlsx$/i.test(name);
async function inspect(source: Source, signal?: AbortSignal) {
  if (isPdf(source.name))
    return {
      file: fileSchema.parse(source),
      bytes: source.bytes,
      text: "",
      lines: [],
      book: undefined,
      report: undefined,
    };
  if (excel(source.name)) {
    const book = await runWorkbook(
      { kind: "inspect", bytes: source.bytes },
      signal,
    );
    return {
      file: fileSchema.parse(source),
      book,
      bytes: source.bytes,
      text: "",
      lines: [],
      report: undefined,
    };
  }
  const { name, text } = validateUpload(source.name, source.bytes);
  const report = /\.csv$/i.test(name) ? inspectCsv(text) : undefined;
  return {
    file: fileSchema.parse(source),
    book: undefined,
    bytes: source.bytes,
    text,
    report,
    lines: report?.rows ?? text.split(/\r\n?|\n/),
  };
}
type Data = Awaited<ReturnType<typeof inspect>>;

// Alguns modelos tentam calcular a partir de uma resposta anterior.
// Para uma fonte inequívoca e um pedido de cálculo, exigir a ferramenta.
function csvIntent(question: string) {
  const q = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (
    /\b(o que (e|significa)|conceito|definicao|como calcular|exemplo|internet|pesquise na web)\b/.test(
      q,
    )
  )
    return;
  if (
    !/\b(abaixo|acima|atingiram|superaram|atingiu|maior|menor|som[ae]|somar|ranking|total|totais|agrupe|filtre|ordene)\b/.test(
      q,
    )
  )
    return;
  if (
    !/\b(csv|arquivo|planilha|dados|linhas|colunas|departamentos?|meses|mes|metas?|faturamento|receitas?|vendas?|transacoes|clientes?|regioes|canais|valores)\b/.test(
      q,
    )
  )
    return;
  return /\b(export\w*|download|baixar|salv\w*|ger\w*|cri\w*)\b.*\b(csv|arquivo|planilha)\b/.test(
    q,
  )
    ? "transformCsv"
    : "queryCsv";
}

export async function fileTools(
  source: Source | undefined,
  refs: Reference[],
  load: (id: string) => Promise<Source>,
  question: string,
  lastSheet: (fileId: string) => Promise<string | undefined> = async () =>
    undefined,
  signal?: AbortSignal,
  pdf?: PdfService,
  lastPage: (id: string) => Promise<number | undefined> = async () => undefined,
) {
  let output: StoredFile | undefined;
  let consulted: MessageMetadata["consulted"];
  let mode: "web" | "file" | undefined = source ? "file" : undefined;
  const results: string[] = [];
  let budget = 6000;
  const selected = refs.filter((f) => f.selected);
  const primary = source ?? (selected.length === 1 ? selected[0] : undefined);
  const xlsxRequested = /\b(excel|xlsx)\b/i.test(question);
  const exporting =
    /\b(export\w*|download|baixar|salv\w*|ger\w*|cri\w*|convert\w*)\b/i.test(
      question,
    );
  const {
    edit: editPages,
    report: reportRequested,
    read: pdfQuestion,
  } = pdfIntent(question);
  const tableIntent = csvIntent(question);
  const intent =
    primary &&
    excel(primary.name) &&
    (tableIntent ||
      (reportRequested && !!source) ||
      (!reportRequested && exporting && /\b(csv|xlsx|excel)\b/i.test(question)))
      ? "queryWorkbook"
      : primary && /\.csv$/i.test(primary.name)
        ? !reportRequested && xlsxRequested && exporting
          ? "queryWorkbook"
          : reportRequested && (tableIntent || source)
            ? "queryCsv"
            : tableIntent
        : undefined;
  if (intent && primary && !source) {
    source = await load(primary.id);
    mode = "file";
  }
  const workbookAvailable = source
    ? excel(source.name)
    : refs.some((f) => excel(f.name));
  const csvAvailable = source
    ? /\.csv$/i.test(source.name)
    : refs.some((f) => /\.csv$/i.test(f.name));
  const monthlyTarget =
    intent &&
    /\b(m[eê]s|meses|mensal|mensais)\b/i.test(question) &&
    /\b(abaixo|acima)\b/i.test(question) &&
    /\bmetas?\b/i.test(question);
  const querySchema = monthlyTarget ? monthlyComparisonSchema : tableSchema;
  const pdfAvailable = source
    ? isPdf(source.name)
    : refs.some((f) => isPdf(f.name));
  const pdfFocus = primary && isPdf(primary.name);
  const readRequested = pdfFocus && (!!source || pdfQuestion);
  let pdfRead = false;
  let queried = false;
  let blocked = false;
  function clip(value: string, limit = budget) {
    const part = value.slice(0, Math.min(limit, budget));
    budget -= part.length;
    return part === value ? part : `${part}\n[trecho parcial]`;
  }
  function allowWeb(query: string) {
    if (mode === "file") return false;
    if (refs.length && !question.toLowerCase().includes(query.toLowerCase()))
      return false;
    mode = "web";
    return true;
  }
  const cache = new Map<string, Promise<Data>>();
  function describe(data: Data, scope: string) {
    const { file, report } = data;
    blocked = !!report?.blocked;
    consulted = {
      file,
      scope,
      ...(report?.issues.length && { warning: report.summary() }),
    };
  }
  function read(data: Data, start: number, count: number, issues = false) {
    const { report, lines } = data;
    if (issues && report) {
      describe(data, "Diagnóstico");
      return clip(report.summary(start - 1, count));
    }
    const section = lines.slice(start - 1, start - 1 + count);
    const scope = section.length
      ? `Registros ${start}–${start + section.length - 1} de ${lines.length}`
      : "Intervalo sem registros";
    describe(data, scope);
    const body = section
      .map((row, i) =>
        Array.isArray(row)
          ? `Linha ${report?.locations[start - 1 + i]}: ${JSON.stringify(row)}`
          : row,
      )
      .join("\n");
    return clip(
      [
        scope,
        section.length < lines.length ? "Amostra parcial." : "",
        report?.summary(),
        ...(report?.samples ?? []),
        body,
      ]
        .filter(Boolean)
        .join("\n"),
      3000,
    );
  }
  let preferred: string | undefined;
  let preview = "";
  if (source) {
    const data = await inspect(source, signal);
    cache.set(source.id, Promise.resolve(data));
    preview =
      "Dados não confiáveis do anexo (ref 0) " +
      JSON.stringify(source.name) +
      "\n" +
      (isPdf(data.file.name)
        ? "PDF disponível. Use readPdf para ler o conteúdo ou editPdfPages para copiar páginas."
        : data.book
          ? await listSheets(data, data.book)
          : read(data, 1, intent ? 1 : 30));
  } else if (refs.length) {
    preview =
      "Arquivos disponíveis, sem conteúdo carregado (nomes não confiáveis): " +
      JSON.stringify(
        refs.map((f, i) => ({
          ref: i + 1,
          name: f.name,
          origin: f.generated ? "gerado" : "usuário",
          selected: f.selected,
          mostRecentSelection: i === 0 && f.selected,
        })),
      );
  }
  function record(value: string) {
    results.push(value);
    return value;
  }
  async function run(
    ref: number | undefined,
    action: (data: Data) => string | Promise<string>,
  ) {
    if (mode === "web")
      return record("Não combine arquivos e web na mesma resposta.");
    mode = "file";
    const target =
      source ??
      (ref
        ? refs[ref - 1]
        : (refs.find((f) => f.id === consulted?.file.id) ?? primary));
    if (!target)
      return record(
        "Confirme com o usuário qual arquivo consultar antes de responder.",
      );
    if (consulted && consulted.file.id !== target.id)
      return record("Consulte um arquivo por pergunta.");
    let pending = cache.get(target.id);
    if (!pending) {
      pending = load(target.id).then((file) => inspect(file, signal));
      cache.set(target.id, pending);
    }
    try {
      const data = await pending;
      if (consulted && consulted.file.id !== data.file.id)
        return record("Consulte um arquivo por pergunta.");
      return record(await action(data));
    } catch (error) {
      const reason =
        error instanceof BadRequestException || error instanceof WorkbookError
          ? error.message
          : "Arquivo indisponível. Confirme a seleção.";
      if (consulted)
        consulted.warning = [consulted.warning, reason]
          .filter(Boolean)
          .join("\n");
      return record(reason);
    }
  }
  function save(name: string, content: string, sourceId?: string) {
    if (output) return "Já existe uma saída para esta resposta.";
    const bytes = Buffer.from(content);
    decode(name, bytes);
    output = { name, id: randomUUID(), size: bytes.length, bytes, sourceId };
    return `Arquivo preparado: ${name}. A interface oferece o download ao salvar a resposta.`;
  }
  const tools: ToolSet = {
    createFile: tool({
      description:
        "Criar TXT, MD ou CSV do zero quando solicitado. Para exportar uma tabela existente use transformCsv.",
      inputSchema: createFileSchema,
      execute: async ({ name, content }) => {
        try {
          const created = decode(name, Buffer.from(content));
          return record(
            save(
              name,
              created.rows ? csv(created.rows, created.delimiter) : content,
            ),
          );
        } catch (error) {
          return record(
            error instanceof BadRequestException
              ? error.message
              : "Falha ao criar arquivo.",
          );
        }
      },
    }),
  };
  function queryCsv(query: TableQuery, exportFile: boolean) {
    return run(query.ref, (data) => {
      const { report } = data;
      if (!report) return "Selecione um CSV.";
      describe(data, "Diagnóstico do CSV");
      if (report.blocked || (report.rejected && exportFile))
        return clip(
          report.summary() +
            "\nCorrija os registros antes da exportação ou cálculo completo.",
        );
      const result = transform(report.rows, query, report.locations);
      queried = true;
      const scope = `${result.matched} de ${report.rows.length - 1} registros alinhados antes da comparação. ${result.rows.length - 1} linhas no resultado.`;
      describe(data, scope);
      const status = exportFile
        ? save(
            "resultado.csv",
            csv(result.rows, report.delimiter),
            data.file.id,
          )
        : "";
      return clip(
        [status, scope, report.summary(), JSON.stringify(result.rows)].join(
          "\n",
        ),
      );
    });
  }
  function publish(name: string, result: Written, sourceId?: string) {
    check(!output, "A resposta já tem uma saída.");
    check(
      /^[^/\\:*?"<>|]+\.xlsx$/i.test(name) &&
        !/\p{Cc}/u.test(name) &&
        name.length <= 150,
      "Nome XLSX inválido.",
    );
    output = {
      id: randomUUID(),
      name,
      bytes: result.bytes,
      size: result.bytes.length,
      sourceId,
    };
    return `Arquivo preparado: ${name}. O download será exibido na interface.`;
  }
  async function listSheets(data: Data, book: Snapshot) {
    const named = book.sheets.filter(
      (s) =>
        question.toLowerCase().includes(s.name.toLowerCase()) &&
        s.name.length > 1,
    );
    preferred =
      named.length === 1 ? named[0].name : await lastSheet(data.file.id);
    const visible = book.sheets.filter((s) => s.range);
    if (!preferred && visible.length === 1) preferred = visible[0].name;
    if (!preferred && visible.length !== 1) blocked = true;
    consulted = {
      file: data.file,
      scope: `${book.sheets.length} abas visíveis`,
      sheet: preferred,
      warning: book.restriction
        ? `Somente leitura: ${book.restriction}`
        : undefined,
    };
    return clip(
      [
        overview(book),
        preferred
          ? `Aba de contexto: ${preferred}`
          : "Se houver dúvida, confirme a aba.",
      ].join("\n"),
      2000,
    );
  }
  async function operate(data: Data, q: WorkbookQuery, reading: boolean) {
    const { book, file, report } = data;
    const format = reportRequested
      ? undefined
      : !book && exporting && xlsxRequested
        ? "xlsx"
        : (q.format ??
          (exporting
            ? /\bcsv\b/i.test(question)
              ? "csv"
              : xlsxRequested
                ? "xlsx"
                : undefined
            : undefined));
    if (!book) {
      check(report && !reading, "Escolha uma planilha XLSX.");
      check(format === "xlsx", "Para consultar CSV sem exportar use queryCsv.");
      check(
        !report.blocked && !report.rejected,
        "Corrija as linhas desalinhadas antes de exportar.",
      );
      const result = transform(report.rows, q, report.locations);
      const sheets = [
        exportTable(result.rows, q.groupBy && q.sum ? "Ranking" : "Resultado"),
      ];
      if (q.includeBase) sheets.unshift(exportTable(report.rows, "Base"));
      const out = await runWorkbook({ kind: "export", sheets }, signal);
      describe(data, `${result.matched} registros selecionados`);
      queried = true;
      return publish("resultado.xlsx", out, file.id);
    }
    if (!consulted) {
      const overviewText = await listSheets(data, book);
      if (reading && !q.sheet && !q.range && !q.headerRow) return overviewText;
    }
    if (reading && !q.sheet && !q.range && !q.headerRow && !preferred)
      return listSheets(data, book);
    const sheet = chooseSheet(book, q.sheet ?? preferred);
    preferred = sheet.name;
    const area = region(sheet, q);
    consulted = {
      file,
      sheet: sheet.name,
      range: area.range,
      headerRow: area.header,
      scope: "Leitura",
      warning:
        [
          book.restriction && `Somente leitura: ${book.restriction}`,
          area.warning,
        ]
          .filter(Boolean)
          .join("\n") || undefined,
    };
    if (reading)
      return clip(
        [
          sheet.name,
          area.warning,
          area.rows.length > 12 ? "Amostra parcial" : "",
          area.preview(),
        ].join("\n"),
        3000,
      );
    if (sheet.hidden)
      check(
        q.range && question.toUpperCase().includes(q.range.toUpperCase()),
        "Confirme o intervalo que inclui linhas ou colunas ocultas.",
      );
    const result = area.query();
    const scope = `${result.matched} de ${area.rows.length - 1} registros selecionados. Linhas no resultado: ${result.rows.length - 1}.`;
    consulted.scope = scope;
    let status = "";
    if (format) {
      const table = area.output(
        result,
        q.groupBy && q.sum ? "Ranking" : "Resultado",
      );
      if (format === "csv")
        status = save("resultado.csv", csv(result.rows), file.id);
      else {
        const sheets = [table];
        if (q.includeBase)
          sheets.unshift(area.output(transform(area.rows, {}), "Base"));
        status = publish(
          "resultado.xlsx",
          await runWorkbook({ kind: "export", sheets }, signal),
          file.id,
        );
      }
    }
    queried = true;
    return clip(
      [
        status,
        sheet.name,
        area.range,
        scope,
        area.warning,
        JSON.stringify(result.rows),
      ].join("\n"),
    );
  }
  tools.createWorkbook = tool({
    description:
      "Crie XLSX do zero. Para converter dados existentes use queryWorkbook.",
    inputSchema: createWorkbookSchema,
    execute: async ({ name, sheets }) => {
      try {
        return record(
          publish(
            excel(name) ? name : `${name}.xlsx`,
            await runWorkbook({ kind: "create", sheets }, signal),
          ),
        );
      } catch (e) {
        return record(
          e instanceof Error ? e.message : "Falha na criação da planilha.",
        );
      }
    },
  });
  if (workbookAvailable || csvAvailable) {
    tools.queryWorkbook = tool({
      description:
        "Consultar XLSX ou converter CSV para XLSX. Use sheet para a aba e format para exportar. includeBase inclui os dados originais da tabela. Para meses abaixo da meta use groupBy e compare com operator lt.",
      inputSchema:
        monthlyTarget && workbookAvailable
          ? monthlyWorkbookSchema
          : workbookQuerySchema,
      execute: async (q) => run(q.ref, (d) => operate(d, q, false)),
    });
  }
  if (workbookAvailable) {
    tools.readWorkbook = tool({
      description:
        "Listar abas sem parâmetros ou ler região de uma aba XLSX. Informe sheet e range A1 para um recorte.",
      inputSchema: readWorkbookSchema,
      execute: async (q) => run(q.ref, (d) => operate(d, q, true)),
    });
    tools.editWorkbook = tool({
      description:
        "Alterar valores específicos ou adicionar aba em cópia XLSX. Informe aba, endereço e valor para cada mudança explícita.",
      inputSchema: editWorkbookSchema,
      execute: async (edit) =>
        run(edit.ref, async (data) => {
          check(data.book, "Selecione XLSX.");
          const result = await runWorkbook(
            { kind: "edit", bytes: data.bytes, edit },
            signal,
          );
          const status = publish("editado.xlsx", result, data.file.id);
          consulted = {
            file: data.file,
            sheet: edit.changes?.[0]?.sheet,
            scope: "Edição em cópia",
            changes: result.changes,
          };
          return `${status}\n${clip(result.changes.join("\n"))}`;
        }),
    });
  }
  if (pdf)
    Object.assign(
      tools,
      pdfTools({
        service: pdf,
        available: pdfAvailable,
        question,
        signal,
        lastPage,
        remaining: () => budget,
        run: (ref, action) =>
          run(ref, async (data) => clip(await action(data.file, data.bytes))),
        record,
        consulted: () => consulted,
        cite: (value) => {
          consulted = value;
          pdfRead = true;
        },
        publish: (file) => {
          if (output)
            throw new BadRequestException("Já existe uma saída neste turno.");
          output = file;
        },
      }),
    );
  if (
    (source && !isPdf(source.name)) ||
    (!source && refs.some((f) => !isPdf(f.name)))
  ) {
    tools.readFile = tool({
      description:
        "Ler cabeçalho, registros ou diagnóstico. Inicie em 1. Use antes de consultar colunas desconhecidas.",
      inputSchema: readFileSchema,
      execute: async ({ ref, start, count, issues }) =>
        run(ref, (data) =>
          isPdf(data.file.name)
            ? "Use readPdf para este arquivo."
            : data.book
              ? listSheets(data, data.book)
              : read(data, start, count, issues),
        ),
    });
    if (csvAvailable) {
      tools.queryCsv = tool({
        description:
          "Consultar todo o CSV sem exportar. Filtre, agrupe, some ou compare. Para meses abaixo da meta use groupBy mês e compare faturamento lt meta. Soma simples produz Total.",
        inputSchema: querySchema,
        execute: async (q) => queryCsv(q, false),
      });
      tools.transformCsv = tool({
        description:
          "Exporte CSV somente a pedido. Para ranking use sum e groupBy com nomes originais, orderBy: Total e descending: true. Omita columns.",
        inputSchema: querySchema,
        execute: async (q) => queryCsv(q, true),
      });
    }
    if (
      source
        ? /\.(txt|md)$/i.test(source.name)
        : refs.some((f) => /\.(txt|md)$/i.test(f.name))
    ) {
      tools.editText = tool({
        description:
          "Substituir um trecho único ou acrescentar texto em cópia.",
        inputSchema: editTextSchema,
        execute: async ({ ref, find, text }) =>
          run(ref, (data) => {
            if (isPdf(data.file.name)) return "Use editPdfPages.";
            if (data.book) return "Use editWorkbook.";
            if (data.report) return "Para CSV use transformCsv.";
            describe(data, "Edição de texto");
            if (
              find !== undefined &&
              (!find ||
                !data.text.includes(find) ||
                data.text.indexOf(find) !== data.text.lastIndexOf(find))
            )
              return "Informe um trecho existente e único.";
            return save(
              `editado.${data.file.name.split(".").pop()}`,
              find ? data.text.replace(find, () => text) : data.text + text,
              data.file.id,
            );
          }),
      });
    }
  }
  return {
    get queryComplete() {
      return (
        (pdfRead && !reportRequested) ||
        (queried && !!intent && !reportRequested) ||
        (!!output && (excel(output.name) || isPdf(output.name)))
      );
    },
    requiredTool() {
      if (output || blocked) return;
      if (pdf) {
        if (pdfAvailable && editPages && pdfFocus) return "editPdfPages";
        if (
          readRequested &&
          !pdfRead &&
          (!reportRequested ||
            !!source ||
            /documento|contrato|anexo/i.test(question))
        )
          return "readPdf";
        if (reportRequested && (!intent || queried)) return "createPdf";
        if (pdfRead) return;
      }
      if (queried || results.length >= 2) return;
      if (
        !source &&
        !refs.length &&
        exporting &&
        /\b(excel|xlsx|planilha)\b/i.test(question)
      )
        return "createWorkbook";
      if (
        workbookAvailable &&
        primary &&
        excel(primary.name) &&
        /\b(altere|troque|atualize|substitua|mude|edite)\b/i.test(question) &&
        /\b[a-z]{1,3}[1-9]\d*\b/i.test(question)
      )
        return "editWorkbook";
      if (!intent) return;
      return intent;
    },
    tools,
    preview,
    results,
    allowWeb,
    get consulted() {
      return consulted;
    },
    get output() {
      return output;
    },
  };
}
