import {
  WEB_SEARCH_TOOL,
  webSearchOutputSchema,
} from "@central-agentes/contracts";

const EMPTY =
  "As pesquisas na web não trouxeram resultados. Responda agora à minha pergunta com o que você sabe, sem pesquisar de novo, e avise que não conseguiu confirmar na web.";

export const searchDigest = (
  steps: ReadonlyArray<{
    toolResults: ReadonlyArray<{ toolName: string; output: unknown }>;
  }>,
): string => {
  const results = steps
    .flatMap((step) => step.toolResults)
    .filter((result) => result.toolName === WEB_SEARCH_TOOL)
    .flatMap((result) => {
      const parsed = webSearchOutputSchema.safeParse(result.output);
      return parsed.success ? parsed.data.results : [];
    });
  if (results.length === 0) return EMPTY;
  const items = results.map(
    ({ title, url, content }, index) =>
      `[${index + 1}] ${title}\n${url}\n${content}`,
  );
  return `Resultados das pesquisas na web que você já fez:\n\n${items.join("\n\n")}\n\nResponda agora à minha pergunta usando esses resultados, sem pesquisar de novo, e cite as fontes como links Markdown no formato [título](url).`;
};
