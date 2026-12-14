import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  type PDFObject,
  PDFStream,
} from "pdf-lib";
import type { PDFPageProxy } from "pdfjs-dist";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  ensure,
  type Page,
  PdfError,
  type Reading,
  selection,
} from "./model.ts";

export async function loadOriginal(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
  ensure(!doc.isEncrypted, "PDF protegido por senha.");
  return doc;
}

// Inspeciona também dicionários diretos dentro de arrays e streams.
export function restriction(doc: PDFDocument) {
  const visited = new Set<PDFObject>();
  const pending = doc.context
    .enumerateIndirectObjects()
    .map(([, item]) => item);
  while (pending.length) {
    const value = pending.pop();
    if (!value || visited.has(value)) continue;
    visited.add(value);
    if (value instanceof PDFStream) pending.push(value.dict);
    if (value instanceof PDFArray)
      for (const item of value.asArray()) pending.push(item);
    if (!(value instanceof PDFDict)) continue;
    for (const [key, child] of value.entries()) {
      const k = key.decodeText();
      if (["ByteRange", "Perms", "AcroForm", "XFA", "SigFlags"].includes(k))
        return "assinaturas ou formulários";
      if (
        [
          "AA",
          "OpenAction",
          "JavaScript",
          "JS",
          "Launch",
          "EF",
          "EmbeddedFiles",
          "AF",
          "RichMediaContent",
        ].includes(k)
      )
        return "ações ou anexos internos";
      if (
        [
          "Outlines",
          "Dests",
          "StructTreeRoot",
          "OCProperties",
          "PageLabels",
          "Names",
        ].includes(k)
      )
        return "estrutura ou destinos vinculados";
      if (k === "Annots" && (!(child instanceof PDFArray) || child.size() > 0))
        return "anotações ou links";
      if (
        child instanceof PDFName &&
        [
          "Sig",
          "Filespec",
          "EmbeddedFile",
          "JavaScript",
          "Launch",
          "RichMedia",
        ].includes(child.decodeText())
      )
        return "conteúdo interativo";
      if (child instanceof PDFArray || child instanceof PDFDict)
        pending.push(child);
    }
  }
  return undefined;
}

async function extract(page: PDFPageProxy, budget: number): Promise<Page> {
  const geometry = JSON.stringify([page.view, page.rotate, page.userUnit]);
  const reader = page.streamTextContent().getReader();
  let text = "",
    lastY: number | undefined,
    lastEnd: number | undefined,
    columns = false,
    cut = false;
  try {
    while (!cut) {
      const { value, done } = await reader.read();
      if (done) break;
      for (const item of value.items) {
        if (typeof item.str !== "string") continue;
        const y = item.transform[5];
        const newline =
          lastY !== undefined &&
          Math.abs(y - lastY) > Math.max(2, item.height / 2);
        const x = item.transform[4];
        const distance = lastEnd === undefined ? 0 : x - lastEnd;
        if (
          !newline &&
          lastEnd !== undefined &&
          distance > Math.max(36, item.height * 4)
        )
          columns = true;
        const gap =
          !text || /\s$/.test(text)
            ? ""
            : newline
              ? "\n"
              : distance > Math.max(0.8, item.height * 0.12)
                ? " "
                : "";
        lastEnd = item.hasEOL ? undefined : x + item.width;
        const part = gap + item.str + (item.hasEOL ? "\n" : "");
        lastY = y;
        const remaining = budget - text.length;
        text += part.slice(0, remaining);
        if (part.length > remaining) {
          cut = true;
          break;
        }
      }
    }
    if (cut) await reader.cancel();
    return {
      number: page.pageNumber,
      geometry,
      text: text.trim(),
      cut,
      columns,
    };
  } finally {
    reader.releaseLock();
    page.cleanup();
  }
}
export async function readDocument(
  bytes: Uint8Array,
  spec?: string,
  inspectOnly = false,
): Promise<Reading> {
  ensure(
    bytes.length <= 5 * 1024 * 1024 &&
      Buffer.from(bytes.subarray(0, 5)).toString() === "%PDF-",
    "Envie um PDF válido de até 5 MiB.",
  );
  const task = getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    stopAtErrors: true,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
  });
  try {
    const document = await task.promise;
    const count = document.numPages;
    ensure(count > 0 && count <= 50, "O PDF deve ter entre 1 e 50 páginas.");
    let reason: string | undefined;
    try {
      const original = await loadOriginal(bytes);
      reason =
        original.getPageCount() === count
          ? restriction(original)
          : "contagem de páginas divergente";
    } catch {
      reason = "estrutura incompatível com cópia segura";
    }
    const pages: Page[] = [];
    let remaining = 200000,
      truncated = false;
    if (!inspectOnly) {
      for (const n of selection(count, spec)) {
        if (remaining <= 0) {
          truncated = true;
          break;
        }
        try {
          const page = await extract(await document.getPage(n), remaining);
          remaining -= page.text.length;
          if (page.cut) {
            truncated = true;
            remaining = 0;
          }
          pages.push(page);
        } catch {
          pages.push({ number: n, geometry: "", text: "", failed: true });
        }
      }
    }
    return { count, pages, truncated, restriction: reason };
  } catch (error) {
    if (error instanceof PdfError) throw error;
    throw new PdfError(
      error instanceof Error && error.name === "PasswordException"
        ? "PDF protegido. Envie uma cópia sem senha."
        : "Não foi possível abrir o PDF. Verifique se está íntegro.",
    );
  } finally {
    await task.destroy();
  }
}
