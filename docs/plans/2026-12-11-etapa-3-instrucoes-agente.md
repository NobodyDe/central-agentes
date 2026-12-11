# Etapa 3: instruções por agente — design e plano

> **Para agentes:** siga as tarefas em ordem, sem sair do plano. Testes enxutos: só os listados aqui. **Não faça commits**: a cópia de trabalho tem mudanças não commitadas do usuário (avatar e diretoria do agente) nos mesmos arquivos. Deixe tudo na cópia de trabalho.

## Design (aprovado: caminho 1)

**Por quê:** cada agente precisa de um "treinamento" próprio: qual a função dele, como deve trabalhar e qual o resultado esperado. Hoje o modelo só recebe as regras da plataforma (data e pesquisa web).

**Como as referências fazem:** LibreChat, openbot, Claude Projects, GPTs e AGENTS.md usam um único campo de texto livre em Markdown ao lado dos dados do agente. Nenhum usa campos separados para função, processo e resultado.

**Decisões:**
- Um campo `instructions` em Markdown por agente, opcional, com no máximo 4.000 caracteres. O limite existe porque o Groq grátis aceita 8 mil tokens por minuto e as instruções são reenviadas a cada passo da pesquisa web (até 3).
- O formulário oferece um botão "Usar modelo", que preenche o campo com três seções: Função, Como trabalhar e Resultado esperado. O campo começa vazio e o modelo aparece também como placeholder.
- O que vai para o modelo, no campo `instructions` do `streamText`:
  1. as instruções do agente dentro de `<agent_instructions>…</agent_instructions>`;
  2. uma linha em branco;
  3. as regras da plataforma (`WebSearchService.instructions()`), se houver.
- O que fica vazio é omitido. Sem nada, vai `undefined`.
- As instruções são lidas a cada mensagem, então uma edição vale já na próxima pergunta, inclusive em conversas abertas.

**Fora do escopo:**
- gerar instruções com IA;
- variáveis como o nome do usuário (dependem do login);
- versões e biblioteca de instruções;
- mostrar as instruções no card do agente.

## Restrições globais

- Limite: `AGENT_INSTRUCTIONS_MAX = 4000` (caracteres, depois do trim). A mensagem de erro do Zod pode ser a padrão.
- Texto vazio ou só com espaços vira `null` no banco, pelo `emptyToNull` que já existe no `agents.service.ts`.
- A arquitetura da API não muda: o repository só faz Prisma e o service tem a lógica. O `architecture.spec.ts` precisa continuar passando.
- Sem dependências novas.
- Não mexer no `.env`.
- Textos da interface em português.

## Tarefa 1: contrato, banco e API dos agentes

**Arquivos:**

| Ação | Arquivo |
|---|---|
| Modificar | `packages/contracts/src/agents.ts` |
| Modificar | `packages/contracts/src/agents.spec.ts` |
| Modificar | `apps/api/prisma/schema.prisma` (model `Agent`: `instructions String?` depois de `description`) |
| Criar | `apps/api/prisma/migrations/20261211190000_add_agent_instructions/migration.sql` |
| Modificar | `apps/api/src/agents/agents.repository.ts` |
| Modificar | `apps/api/src/agents/agents.service.ts` |
| Modificar | `apps/api/src/agents/agents.service.spec.ts` |

**Contrato:**
- Exportar `AGENT_INSTRUCTIONS_MAX = 4000`.
- `agentSchema` ganha `instructions: z.string().nullable()`.
- `createAgentSchema` ganha `instructions: z.string().trim().max(AGENT_INSTRUCTIONS_MAX).optional()`.
- O `updateAgentSchema` herda o campo pelo `.partial()`.

**Migration:** escrita à mão, porque o banco pode estar desligado. Conteúdo exato:

```sql
-- AlterTable
ALTER TABLE "agents" ADD COLUMN "instructions" TEXT;
```

Depois da migration, rodar `pnpm --filter api exec prisma generate`.

**Repository:** `create` e `update` aceitam `instructions` (`string | null`, opcional no update), do mesmo jeito que `description`.

**Service:**
- O DTO devolve `instructions: row.instructions`.
- `create` grava `emptyToNull(input.instructions)`.
- `update` só envia `instructions` quando o campo vem, igual a `description`.

**Testes:**
1. Em `agents.spec.ts`, um teste novo: "apara as instruções e rejeita mais de 4000 caracteres". Ele verifica que `"  ## Função  "` vira `"## Função"`, que `"a".repeat(4000)` passa e que `"a".repeat(4001)` falha.
2. Em `agents.service.spec.ts`, estender o teste "create grava com dono atual e campos opcionais normalizados como null". A entrada passa a ter `instructions: "  "` e o esperado no repository passa a ter `instructions: null`. Não criar teste novo.
3. Ajustar os outros testes que comparam objetos inteiros só no que for necessário para incluir o campo.

**Verificação:**
- `pnpm --filter @central-agentes/contracts test` passa.
- `pnpm --filter api test` passa.
- `pnpm typecheck` passa.

## Tarefa 2: instruções do agente no chat

**Arquivos:**

| Ação | Arquivo |
|---|---|
| Criar | `apps/api/src/conversations/compose-instructions.ts` |
| Criar | `apps/api/src/conversations/compose-instructions.spec.ts` |
| Modificar | `apps/api/src/conversations/chat.service.ts` |
| Modificar | `apps/api/src/conversations/chat.service.spec.ts` |

**Função nova:** `composeInstructions(agentInstructions: string | null | undefined, platform: string | undefined): string | undefined`.
- Monta as partes não vazias, depois do trim:
  - ``` `<agent_instructions>\n${agentInstructions.trim()}\n</agent_instructions>` ```;
  - `platform`.
- Junta as partes com `"\n\n"`.
- Sem partes, devolve `undefined`.

**No `chat.service.ts`:** trocar `instructions: this.webSearch.instructions()` por `instructions: composeInstructions(agent.instructions, this.webSearch.instructions())`. O `agent` já vem completo do `findForUser` (`include: { agent: true }`).

**Testes:**
- Em `compose-instructions.spec.ts`, 2 testes:
  - "põe as instruções do agente antes das regras da plataforma": `composeInstructions("Seja breve.", "Hoje é X.")` resulta em `"<agent_instructions>\nSeja breve.\n</agent_instructions>\n\nHoje é X."`.
  - "omite partes vazias": `composeInstructions("  ", "Hoje é X.")` resulta em `"Hoje é X."`, e `composeInstructions(null, undefined)` resulta em `undefined`.
- Em `chat.service.spec.ts`, 1 teste novo: "envia as instruções do agente ao modelo".
  - O agente do mock tem `instructions: "Seja breve."`.
  - Depois do `reply`, a mensagem `system` do primeiro `doStream` do modelo mock contém `"<agent_instructions>\nSeja breve.\n</agent_instructions>"`.
  - Se necessário, o `agent` padrão do mock ganha `instructions: null`.

**Verificação:**
- `pnpm --filter api test` passa.
- `pnpm typecheck` passa.
- `pnpm lint` passa, sem avisos novos.

## Tarefa 3: campo no formulário do agente

**Arquivos:**

| Ação | Arquivo |
|---|---|
| Modificar | `apps/app/src/features/agents/components/agent-form-sheet.tsx` |

**Padrão:** seguir o de "Descrição (opcional)" (`Label`, `Textarea` e `register`, com erro abaixo), logo depois dele.
- `EMPTY_VALUES` ganha `instructions: ""`.
- Ao editar, o valor inicial é `agent.instructions ?? ""`.
- Label: "Instruções (opcional)". Id: `agent-instructions`. O `Textarea` tem `rows={10}`, fonte monoespaçada (`font-mono text-sm`) e `placeholder` igual ao modelo.
- Abaixo do campo, uma linha com:
  - à esquerda, o botão `Button` `variant="ghost"` `size="sm"` `type="button"` com o texto "Usar modelo". Ele chama `setValue("instructions", AGENT_INSTRUCTIONS_TEMPLATE, { shouldDirty: true })` e só aparece quando o campo está vazio (use `watch("instructions")`);
  - à direita, o contador `{n}/4000` em texto pequeno e discreto, usando `AGENT_INSTRUCTIONS_MAX`.
- Constante `AGENT_INSTRUCTIONS_TEMPLATE` no próprio arquivo, com este texto exato:

```
## Função
Você é um agente que ...

## Como trabalhar
- ...
- Se faltar informação, pergunte antes de responder.

## Resultado esperado
...
```

- O erro de tamanho aparece como os outros erros do formulário.

**Verificação:**
- `pnpm --filter app typecheck` (ou `pnpm typecheck`) passa.
- `pnpm build` passa.
- `pnpm lint` passa, sem avisos novos.
- Sem testes de front, como nas etapas anteriores.

## Pontos de atenção na revisão

- Edição que apaga as instruções: o update com `instructions: ""` precisa gravar `null`, e não deixar o texto antigo.
- O texto com acentos e Markdown volta igual do banco para o formulário.
- O último passo da pesquisa web (`prepareStep`) continua recebendo as instruções, porque o `instructions` do `streamText` vale para todos os passos.
