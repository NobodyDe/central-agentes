import type { ChatFile, MessageMetadata } from "@central-agentes/contracts";
import type { Reading } from "./model.js";

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function pdfContext(
  file: ChatFile,
  doc: Reading,
  search?: string,
  budget = 6000,
) {
  const empty: number[] = [],
    failed: number[] = [],
    short: number[] = [];
  const hits: { number: number; text: string; index: number }[] = [];
  const needle = fold(search ?? "");
  for (const page of doc.pages) {
    if (page.failed) {
      failed.push(page.number);
      continue;
    }
    const text = page.text.normalize("NFC").replace(/\s+/g, " ").trim();
    if (!text) {
      empty.push(page.number);
      continue;
    }
    if (text.length < 30) short.push(page.number);
    const index = fold(text).indexOf(needle);
    if (index >= 0) hits.push({ number: page.number, text, index });
  }
  const warnings: string[] = [];
  if (empty.length)
    warnings.push(
      `Sem texto extraível nas páginas ${empty.join(", ")}. Podem estar em branco ou conter imagens. OCR indisponível.`,
    );
  if (failed.length) warnings.push(`Falha nas páginas ${failed.join(", ")}.`);
  if (short.length)
    warnings.push(`Pouco texto nas páginas ${short.join(", ")}.`);
  if (doc.truncated)
    warnings.push("Limite de leitura atingido. Consulte um intervalo menor.");
  if (doc.restriction)
    warnings.push(
      `Cópia e visualização direta restritas por ${doc.restriction}.`,
    );
  const scope = `Páginas examinadas: ${doc.pages.length} de ${doc.count}`;
  if (doc.pages.some((page) => page.columns))
    warnings.push(
      "Há trechos com possível tabela ou colunas. Confira a ordem de leitura no original.",
    );
  const available = Math.max(0, budget - warnings.join(" ").length - 320);
  const size = Math.max(
    0,
    Math.floor(available / Math.max(1, hits.length)) - 20,
  );
  let clipped = false;
  const snippets: string[] = [];
  const pages: number[] = [];
  for (const hit of hits) {
    if (!size) {
      clipped = true;
      break;
    }
    const start = Math.max(
      0,
      Math.min(hit.text.length - size, hit.index - Math.floor(size / 3)),
    );
    const end = start + size;
    if (start || end < hit.text.length) clipped = true;
    pages.push(hit.number);
    snippets.push(
      `[p. ${hit.number}] ${start ? "…" : ""}${hit.text.slice(start, end)}${end < hit.text.length ? "…" : ""}`,
    );
  }
  if (clipped)
    warnings.push("Trechos parciais. Não trate a síntese como integral.");
  const partial = !!(doc.truncated || empty.length || failed.length || clipped);
  const warning = warnings.join("\n") || undefined;
  const consulted: NonNullable<MessageMetadata["consulted"]> = {
    file,
    scope,
    pages,
    pageCount: doc.count,
    lastPage: search ? pages.at(-1) : doc.pages.at(-1)?.number,
    canPreview: !doc.restriction,
    partial,
    warning,
  };
  const message = [
    scope,
    warning,
    search && !hits.length
      ? "Expressão não localizada no texto examinado. Não conclua que o documento inteiro omite o assunto."
      : "",
    ...snippets,
  ]
    .filter(Boolean)
    .join("\n");
  return { consulted, message };
}
