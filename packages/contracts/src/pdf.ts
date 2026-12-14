import { z } from "zod";

const ref = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("0 para o anexo atual ou número da lista");
const pages = z
  .string()
  .trim()
  .min(1)
  .max(240)
  .describe("Páginas físicas a partir de 1, como 2,4-6");
export const readPdfSchema = z.object({
  ref,
  pages: pages.optional(),
  search: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .optional()
    .describe("Trecho ou palavra literal. Omita para resumo."),
});
export const editPdfSchema = z.object({
  ref,
  operation: z.enum(["extract", "remove", "reorder"]),
  pages,
});
export const createPdfSchema = z
  .object({
    title: z.string().trim().min(1).max(220),
    name: z.string().max(150).optional(),
    sections: z
      .array(
        z.object({
          heading: z.string().trim().max(200).optional(),
          text: z
            .string()
            .trim()
            .min(1)
            .max(16000)
            .describe(
              "Texto simples, quebras de linha e listas com hífen. Sem Markdown.",
            ),
        }),
      )
      .min(1)
      .max(40),
  })
  .refine((v) => v.sections.reduce((n, s) => n + s.text.length, 0) <= 100000);
export type PdfReport = z.infer<typeof createPdfSchema>;
export type PdfEdit = z.infer<typeof editPdfSchema>;
export type PdfRead = z.infer<typeof readPdfSchema>;
