import { SaxesParser } from "saxes";
import { fromBufferPromise } from "yauzl";
import { bounds, check, MAX_CELLS, point } from "./model.ts";

const simple =
  /^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/(core|app)\.xml|xl\/(?:workbook|styles|sharedStrings|theme\/theme\d+|worksheets\/sheet\d+)\.xml|xl\/_rels\/workbook\.xml\.rels)$/;
const mib = 1024 * 1024;
export async function validatePackage(bytes: Buffer) {
  check(
    bytes.length <= 5 * mib &&
      bytes.length >= 4 &&
      bytes.readUInt32LE() === 0x04034b50,
    "Envie um XLSX de até 5 MiB, sem senha.",
  );
  const zip = await fromBufferPromise(bytes, {
    lazyEntries: true,
    strictFileNames: true,
  });
  const names = new Set<string>();
  let expanded = 0,
    cells = 0,
    merged = 0,
    sheets = 0;
  let content = false,
    relation = false,
    root = false;
  let restriction = "";
  try {
    check(zip.entryCount <= 1000, "O XLSX excede 1.000 entradas.");
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      check(
        !names.has(name.toLowerCase()) &&
          !entry.isEncrypted() &&
          !name.includes("\\") &&
          !name.split("/").includes(".."),
        "Pacote com caminho duplicado, inseguro ou protegido.",
      );
      names.add(name.toLowerCase());
      check(
        !/vbaProject|macrosheets|activeX|\/embeddings\//i.test(name),
        "Macros ou objetos incorporados não são aceitos.",
      );
      if (!simple.test(name) && !name.endsWith("/"))
        restriction ||= "componentes avançados ou desconhecidos";
      const xml = /\.(xml|rels)$/i.test(name);
      const parser = new SaxesParser();
      parser.on("doctype", () => check(false, "Declaração XML não permitida."));
      parser.on("opentag", ({ name: tag, attributes: attrs }) => {
        const key = tag.split(":").pop();
        const type = attrs.ContentType ?? "";
        check(
          !/macroEnabled|vbaProject|activeX/i.test(type),
          "Macros não são aceitas.",
        );
        if (
          name === "[Content_Types].xml" &&
          attrs.PartName === "/xl/workbook.xml" &&
          type ===
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"
        )
          content = true;
        if (key === "Relationship") {
          if (attrs.TargetMode === "External")
            restriction ||= "vínculos externos";
          else {
            if (
              name === "_rels/.rels" &&
              attrs.Type?.endsWith("/officeDocument") &&
              /^\/?xl\/workbook\.xml$/.test(attrs.Target)
            )
              root = true;
            if (
              name === "xl/_rels/workbook.xml.rels" &&
              attrs.Type?.endsWith("/worksheet")
            )
              relation = true;
          }
        }
        if (name === "xl/workbook.xml" && key === "sheet") {
          check(++sheets <= 10, "Máximo de 10 abas por arquivo.");
          if (attrs.state && attrs.state !== "visible")
            restriction ||= "abas ocultas";
        }
        if (key === "c" && name.startsWith("xl/worksheets/")) {
          check(++cells <= MAX_CELLS, "O arquivo excede 50 mil células.");
          if (attrs.r) point(attrs.r);
        }
        if (key === "mergeCell") {
          merged += bounds(attrs.ref).area;
          check(merged <= MAX_CELLS, "Muitas células mescladas.");
        }
        if (key === "col" && attrs.max)
          check(Number(attrs.max) <= 16384, "Coluna inválida.");
        if (key === "row" && attrs.r)
          check(Number(attrs.r) <= 1048576, "Linha inválida.");
        if (key === "f") restriction ||= "fórmulas";
        if (key === "mergeCell") restriction ||= "células mescladas";
        if (
          key === "sheetProtection" ||
          (key === "workbookProtection" && Object.keys(attrs).length > 0)
        )
          restriction ||= "proteção";
        if (key === "extLst" && name === "xl/styles.xml") return;
        if (key === "definedName" && attrs.name === "_xlnm._FilterDatabase")
          return;
        if (
          /^(conditionalFormatting|dataValidations|drawing|extLst|hyperlink|definedName|legacyDrawing|pivotTable|oleObjects|r|customSheetView|tablePart|rowBreaks|colBreaks|picture)$/.test(
            key ?? "",
          )
        )
          restriction ||= "recursos avançados";
      });
      const stream = await zip.openReadStreamPromise(entry);
      let size = 0;
      const decoder = new TextDecoder("utf-8", { fatal: true });
      for await (const chunk of stream) {
        size += chunk.length;
        expanded += chunk.length;
        check(
          size <= 20 * mib && expanded <= 50 * mib,
          "Limite de descompactação excedido.",
        );
        if (xml) parser.write(decoder.decode(chunk, { stream: true }));
      }
      if (xml) parser.write(decoder.decode()).close();
    }
  } finally {
    zip.close();
  }
  check(
    content && root && relation && sheets > 0 && names.has("xl/workbook.xml"),
    "Estrutura de pasta de trabalho XLSX inválida.",
  );
  return { sheets, restriction };
}
