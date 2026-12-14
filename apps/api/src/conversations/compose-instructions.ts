// Instruções do agente primeiro, regras da plataforma depois; partes vazias
// são omitidas e, sem nenhuma, não há `instructions` para o modelo.
export const composeInstructions = (
  agentInstructions: string | null | undefined,
  platform: string | undefined,
): string | undefined => {
  const parts: string[] = [];
  const agent = agentInstructions?.trim();
  if (agent) {
    parts.push(`<agent_instructions>\n${agent}\n</agent_instructions>`);
  }
  const rules = platform?.trim();
  if (rules) parts.push(rules);
  return parts.length === 0 ? undefined : parts.join("\n\n");
};
