import { randomUUID } from "node:crypto";
import {
  type ChatFile,
  createPdfSchema,
  editPdfSchema,
  type MessageMetadata,
  readPdfSchema,
} from "@central-agentes/contracts";
import { BadRequestException } from "@nestjs/common";
import { type ToolSet, tool } from "ai";
import type { StoredFile } from "../files.repository.js";
import { pdfContext } from "./context.js";
import { type PdfService, pdfName } from "./pdf.service.js";

type Citation = NonNullable<MessageMetadata["consulted"]>;
type Options = {
  service: PdfService;
  available: boolean;
  question: string;
  signal?: AbortSignal;
  remaining: () => number;
  run: (
    ref: number | undefined,
    action: (file: ChatFile, bytes: Uint8Array) => Promise<string>,
  ) => Promise<string>;
  lastPage: (id: string) => Promise<number | undefined>;
  consulted: () => Citation | undefined;
  cite: (value: Citation) => void;
  publish: (file: StoredFile) => void;
  record: (value: string) => string;
};
export const isPdf = (name: string) => /\.pdf$/i.test(name);

export function pdfIntent(question: string) {
  const edit =
    !/\b(extraia|extrair)\s+(?:o\s+|os\s+|as\s+)?(texto|conteúdo|conteudo|dados|informaç|valores|trecho)/i.test(
      question,
    ) &&
    /\b(extraia|extrair|separe|separar|recorte|remova|remover|exclua|retire|reorden\w*|reorganiz\w*|inverta|mantenha|apenas as p[áa]ginas|somente as p[áa]ginas)\b/i.test(
      question,
    ) &&
    /p[áa]g|\d/i.test(question);
  const report =
    /\bpdf\b/i.test(question) &&
    !edit &&
    /\b(gerar?|gere|criar?|crie|monte|faça|export\w*|baixar|salv\w*|convert\w*|produza)\b/i.test(
      question,
    );
  const read =
    /\b(pdf|documento|contrato|cl[áa]usula|renova[çc][ãa]o|prazo|resuma|resumir|p[áa]ginas?)\b/i.test(
      question,
    );
  return { edit, report, read };
}

export function pdfTools(options: Options) {
  const { service, signal, run, question } = options;
  function save(
    name: string,
    bytes: Uint8Array<ArrayBuffer>,
    count: number,
    sourceId?: string,
  ) {
    options.publish({
      name: pdfName(name),
      bytes,
      id: randomUUID(),
      size: bytes.byteLength,
      sourceId,
    });
    return `PDF preparado com ${count} ${count === 1 ? "página" : "páginas"}. O botão de download será exibido pelo chat.`;
  }
  const tools: ToolSet = {
    createPdf: tool({
      description:
        "Gerar um relatório PDF novo em A4 com base nos dados fornecidos ou consultados. Não reproduza conteúdo ausente.",
      inputSchema: createPdfSchema,
      execute: async (input) => {
        try {
          const consulted = options.consulted();
          const name = input.name ?? "relatorio.pdf";
          const source = consulted
            ? [
                consulted.file.name,
                consulted.sheet,
                consulted.pages?.length
                  ? `p. ${consulted.pages.join(", ")}`
                  : consulted.scope,
                consulted.partial ? "leitura parcial" : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined;
          const result = await service.create(input, source, signal);
          return options.record(
            save(
              isPdf(name) ? name : `${name}.pdf`,
              result.bytes,
              result.count,
              consulted?.file.id,
            ),
          );
        } catch (error) {
          return options.record(
            error instanceof BadRequestException
              ? error.message
              : "Falha ao gerar o PDF.",
          );
        }
      },
    }),
  };
  if (!options.available) return tools;
  tools.readPdf = tool({
    description:
      "Ler texto por páginas físicas (capa = 1) ou pesquisar expressão literal no PDF. Para resumir, omita search. Sem pages, pesquisa o documento inteiro.",
    inputSchema: readPdfSchema,
    execute: async ({ ref, pages, search }) =>
      run(ref, async (file, bytes) => {
        if (!isPdf(file.name)) return "Escolha um PDF.";
        if (
          /p[áa]gina\s+(seguinte|anterior)|pr[oó]xima\s+p[áa]gina/i.test(
            question,
          )
        ) {
          const last =
            options.consulted()?.lastPage ?? (await options.lastPage(file.id));
          if (!last) return "Confirme a página inicial.";
          pages = String(last + (/anterior/i.test(question) ? -1 : 1));
        }
        const doc = await service.read(bytes, pages, signal);
        const context = pdfContext(file, doc, search, options.remaining());
        options.cite(context.consulted);
        return context.message;
      }),
  });
  tools.editPdfPages = tool({
    description:
      "Criar cópia sem alterar original. extract conserva a ordem pedida, remove omite as páginas informadas e reorder exige todas as páginas exatamente uma vez.",
    inputSchema: editPdfSchema,
    execute: async (input) =>
      run(input.ref, async (file, bytes) => {
        if (!isPdf(file.name)) return "Escolha um PDF.";
        const result = await service.edit(bytes, input, signal);
        const order = result.order ?? [];
        const scope = `Ordem das páginas originais: ${order.join(", ")}`;
        options.cite({
          file,
          scope,
          pages: order,
          lastPage: order.at(-1),
          canPreview: true,
          changes: [scope],
        });
        return `${save("copia.pdf", result.bytes, result.count, file.id)} ${scope}`;
      }),
  });
  return tools;
}
