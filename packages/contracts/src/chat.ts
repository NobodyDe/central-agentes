import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 20_000;
export const HISTORY_LIMIT = 20;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const fileSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  size: z.number().int().nonnegative(),
});
export type ChatFile = z.infer<typeof fileSchema>;

export const createFileSchema = z.object({
  name: z.string().describe("Nome com extensão txt, md ou csv"),
  content: z
    .string()
    .min(1)
    .describe("Conteúdo completo. CSV deve incluir cabeçalho."),
});
const fileRef = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("0 para a fonte atual ou número indicado na lista de arquivos");
export const readFileSchema = z.object({
  ref: fileRef,
  issues: z
    .boolean()
    .optional()
    .describe("Consultar ocorrências do diagnóstico por índice"),
  start: z.number().int().positive(),
  count: z.number().int().min(1).max(100),
});
export const editTextSchema = z.object({
  ref: fileRef,
  find: z
    .string()
    .optional()
    .describe("Trecho único a substituir. Omita para acrescentar ao fim."),
  text: z.string(),
});
export const tableSchema = z.object({
  ref: fileRef,
  compare: z
    .object({
      left: z.string(),
      operator: z.enum(["lt", "gt", "eq", "lte", "gte"]),
      right: z.string(),
    })
    .optional()
    .describe(
      "Comparar duas colunas numéricas. Com groupBy, comparar as somas por grupo. Sem groupBy, comparar linha a linha.",
    ),
  filter: z
    .object({ column: z.string(), value: z.string() })
    .nullish()
    .describe("Igualdade exata"),
  sum: z
    .string()
    .optional()
    .describe("Coluna a somar, até duas casas decimais"),
  groupBy: z.string().optional().describe("Agrupar soma por coluna"),
  orderBy: z.string().optional(),
  descending: z.boolean().optional(),
  columns: z
    .array(z.string())
    .min(1)
    .optional()
    .describe("Colunas finais na ordem desejada"),
});
export type TableQuery = z.infer<typeof tableSchema>;

const sheetName = z.string().min(1).max(31);
const sheetSelection = {
  ref: fileRef,
  sheet: sheetName
    .optional()
    .describe("Nome exato da aba. Omita para continuar na última aba."),
  range: z
    .string()
    .max(24)
    .optional()
    .describe(
      "Intervalo A1, por exemplo B4:H64. Inclua o cabeçalho para consultar.",
    ),
  headerRow: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Número físico da linha de cabeçalho"),
};
export const readWorkbookSchema = z.object(sheetSelection);
export const workbookQuerySchema = tableSchema.extend({
  ...sheetSelection,
  format: z
    .enum(["xlsx", "csv"])
    .optional()
    .describe("Somente quando solicitarem download"),
  includeBase: z
    .boolean()
    .optional()
    .describe("Incluir Base e Resultado no XLSX"),
});
export type WorkbookQuery = z.infer<typeof workbookQuerySchema>;
export const monthlyWorkbookSchema: z.ZodType<WorkbookQuery> =
  workbookQuerySchema
    .pick({
      sheet: true,
      range: true,
      headerRow: true,
      ref: true,
      filter: true,
      format: true,
      includeBase: true,
    })
    .extend({
      groupBy: z.string().describe("Nome da coluna de mês"),
      left: z.string().describe("Coluna do valor realizado"),
      right: z.string().describe("Coluna da meta"),
      operator: z.enum(["lt", "gt"]).describe("lt abaixo ou gt acima"),
    })
    .transform(({ left, right, operator, ...query }) => ({
      ...query,
      compare: { left, right, operator },
    }));
const scalar = z.union([
  z.string().max(32767),
  z.number(),
  z.boolean(),
  z.null(),
]);
const newSheetSchema = z.object({
  name: sheetName,
  columns: z
    .array(
      z.object({
        name: z.string().min(1).max(255),
        type: z.enum([
          "text",
          "number",
          "currency",
          "percent",
          "date",
          "boolean",
        ]),
      }),
    )
    .min(1)
    .max(256),
  rows: z
    .array(z.array(scalar).max(256))
    .max(5000)
    .optional()
    .describe(
      "Datas AAAA-MM-DD, percentuais em fração. Omita para modelo vazio.",
    ),
});
export const createWorkbookSchema = z.object({
  name: z.string().max(150),
  sheets: z.array(newSheetSchema).min(1).max(10),
});
export const editWorkbookSchema = z.object({
  ref: fileRef,
  changes: z
    .array(
      z.object({
        sheet: sheetName,
        address: z.string().max(10),
        value: scalar,
      }),
    )
    .min(1)
    .max(100)
    .optional(),
  addSheet: newSheetSchema.optional(),
});
export type WorkbookEdit = z.infer<typeof editWorkbookSchema>;
export type WorkbookSheet = z.infer<typeof newSheetSchema>;

export const monthlyComparisonSchema: z.ZodType<TableQuery> = tableSchema
  .pick({ ref: true, filter: true })
  .extend({
    groupBy: z.string().describe("Nome exato da coluna de mês"),
    left: z.string().describe("Coluna de valor realizado"),
    right: z.string().describe("Coluna da meta"),
    operator: z.enum(["lt", "gt"]).describe("lt abaixo, gt acima"),
  })
  .transform(({ left, right, operator, ...query }) => ({
    ...query,
    compare: { left, right, operator },
  }));

export const messageStatusSchema = z.enum(["completa", "interrompida", "erro"]);

export type MessageStatus = z.infer<typeof messageStatusSchema>;

export const usageSummarySchema = z.object({
  inputTokens: z.number().int().min(0).optional(),
  outputTokens: z.number().int().min(0).optional(),
  totalTokens: z.number().int().min(0).optional(),
});

export type UsageSummary = z.infer<typeof usageSummarySchema>;

export const messageMetadataSchema = z.object({
  skipFiles: z.boolean().optional(),
  consulted: z
    .object({
      file: fileSchema,
      scope: z.string(),
      pages: z.array(z.number().int().positive()).optional(),
      pageCount: z.number().int().positive().optional(),
      lastPage: z.number().int().positive().optional(),
      canPreview: z.boolean().optional(),
      partial: z.boolean().optional(),
      sheet: z.string().optional(),
      range: z.string().optional(),
      headerRow: z.number().optional(),
      changes: z.array(z.string()).optional(),
      warning: z.string().optional(),
    })
    .optional(),
  file: fileSchema.optional(),
  status: messageStatusSchema.optional(),
  model: z.string().optional(),
  usage: usageSummarySchema.optional(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

const textPartSchema = z.object({
  type: z.literal("text"),
  text: z
    .string()
    .max(MAX_MESSAGE_LENGTH)
    .refine((text) => text.trim().length > 0),
});

export const userTextMessageSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  role: z.literal("user"),
  parts: z.tuple([textPartSchema]),
  metadata: z.unknown().optional(),
});

export const chatTriggerSchema = z.enum([
  "submit-message",
  "regenerate-message",
]);

export const chatRequestSchema = z.object({
  skipFiles: z.boolean().optional(),
  fileId: z.uuid().optional(),
  message: userTextMessageSchema,
  trigger: chatTriggerSchema,
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.looseObject({ type: z.string() })),
  metadata: messageMetadataSchema.optional(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
