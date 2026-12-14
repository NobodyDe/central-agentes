import type { PdfEdit, PdfReport } from "@central-agentes/contracts";
import {
  PDFDocument,
  type PDFFont,
  type PDFPage,
  rgb,
  StandardFonts,
} from "pdf-lib";
import { ensure, type Generated, PdfError, selection } from "./model.ts";
import { loadOriginal, readDocument } from "./reader.ts";

async function save(doc: PDFDocument) {
  const bytes = new Uint8Array(await doc.save());
  ensure(
    bytes.length <= 5 * 1024 * 1024,
    "PDF gerado acima de 5 MiB. Reduza o conteúdo.",
  );
  const check = await readDocument(bytes);
  ensure(
    check.count === doc.getPageCount() &&
      !check.truncated &&
      !check.pages.some((p) => p.failed),
    "Não foi possível conferir todas as páginas da saída.",
  );
  return { bytes, check };
}
export async function edit(
  bytes: Uint8Array,
  input: PdfEdit,
): Promise<Generated> {
  const info = await readDocument(bytes, undefined, true);
  ensure(
    !info.restriction,
    `Cópia bloqueada por ${info.restriction}. O original foi preservado.`,
  );
  const order = selection(info.count, input.pages, input.operation);
  const source = await readDocument(bytes, order.join(","));
  ensure(
    !source.truncated && source.pages.every((p) => !p.failed),
    "Não foi possível verificar as páginas escolhidas.",
  );
  const output = await PDFDocument.create();
  const copied = await output.copyPages(
    await loadOriginal(bytes),
    order.map((n) => n - 1),
  );
  for (const page of copied) output.addPage(page);
  const result = await save(output);
  ensure(
    result.check.pages.every(
      (p, i) =>
        p.geometry === source.pages[i].geometry &&
        p.text === source.pages[i].text,
    ),
    "A cópia não preservou o conteúdo ou o formato das páginas.",
  );
  return { bytes: result.bytes, count: order.length, order };
}

const ink = rgb(0.09, 0.17, 0.26),
  accent = rgb(0.02, 0.39, 0.4),
  muted = rgb(0.32, 0.39, 0.46);
const width = 595.28,
  height = 841.89,
  left = 52;
function wrap(text: string, font: PDFFont, size: number, available: number) {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    let candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= available) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    for (const char of word) {
      candidate = current + char;
      if (font.widthOfTextAtSize(candidate, size) > available) {
        lines.push(current);
        current = char;
      } else current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}
export async function create(
  input: PdfReport,
  source?: string,
): Promise<Generated> {
  const doc = await PDFDocument.create();
  doc.setTitle(input.title);
  doc.setCreator("Central de Agentes");
  const text = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const expected: string[][] = [];
  let page: PDFPage,
    y = 0;
  function next() {
    ensure(doc.getPageCount() < 50, "O relatório excede 50 páginas.");
    page = doc.addPage([width, height]);
    expected.push([]);
    page.drawRectangle({
      x: left,
      y: height - 49,
      width: 15,
      height: 10,
      color: accent,
    });
    page.drawText("CENTRAL DE AGENTES", {
      x: left + 23,
      y: height - 48,
      font: bold,
      size: 10,
      color: ink,
    });
    page.drawLine({
      start: { x: left, y: 55 },
      end: { x: width - left, y: 55 },
      thickness: 0.6,
      color: rgb(0.77, 0.83, 0.85),
    });
    y = height - 88;
  }
  function block(
    content: string,
    size: number,
    font: PDFFont,
    color = ink,
    keep = false,
  ) {
    const clean = content
      .normalize("NFC")
      .replace(/[\u00a0\u202f]/g, " ")
      .replace(/\u2011/g, "-");
    const lines = wrap(clean, font, size, width - 2 * left - 2);
    const leading = size * 1.42;
    if (keep && y - lines.length * leading < 94) next();
    for (const line of lines) {
      if (y < 77) next();
      page.drawText(line, { x: left, y, font, size, color });
      expected[expected.length - 1].push(line);
      y -= leading;
    }
    y -= 6;
  }
  try {
    next();
    block(input.title, 23, bold, ink, true);
    for (const section of input.sections) {
      if (section.heading) {
        y -= 7;
        block(section.heading, 14, bold, accent, true);
      }
      for (const paragraph of section.text.split(/\r?\n/)) {
        if (paragraph.trim()) block(paragraph, 11, text);
        else y -= 4;
      }
    }
    if (source) block(`Fonte: ${source}`, 9, text, muted);
    const pages = doc.getPages();
    pages.forEach((p, i) => {
      const label = `Página ${i + 1} de ${pages.length}`;
      p.drawText(label, {
        x: width - left - text.widthOfTextAtSize(label, 9),
        y: 35,
        font: text,
        size: 9,
        color: muted,
      });
    });
  } catch (error) {
    if (error instanceof PdfError) throw error;
    throw new PdfError(
      "O PDF contém um caractere incompatível com a fonte. Substitua emojis ou símbolos especiais.",
    );
  }
  const result = await save(doc);
  const compact = (v: string) => v.normalize("NFC").replace(/\s+/g, "");
  ensure(
    result.check.pages.every((p, i) =>
      compact(p.text).includes(compact(expected[i].join(""))),
    ),
    "O texto do PDF gerado não pôde ser validado.",
  );
  return { bytes: result.bytes, count: result.check.count };
}
