# Etapa 2: pesquisa na web — plano de implementação

> **Para quem implementa:** siga as tarefas na ordem, uma de cada vez. Cada passo tem caixa (`- [ ]`). Não acrescente nada que o plano não pede.

**Objetivo:** todo agente, em qualquer modelo do catálogo, pode pesquisar na web durante a resposta e citar as fontes.

**Arquitetura:** uma ferramenta `webSearch` nossa, definida com `tool()` do AI SDK, que chama a API de busca do Tavily por `fetch`. O `streamText` do chat passa a rodar em loop (até 3 passos): o modelo decide se pesquisa, recebe os resultados e responde. O serviço de busca fica atrás de uma interface (`SearchBackend`), para o SearXNG poder entrar depois sem mexer no chat. O front mostra a pesquisa e as fontes acima do texto da resposta.

**Stack:** NestJS 12, AI SDK `ai` 7.1.1 (`tool`, `isStepCount`, `prepareStep`, `isToolUIPart`, `getToolName`), Zod 4 em `@central-agentes/contracts`, React 19.

## Design (decidido com o usuário)

- **Ligada para todos os agentes.** Não há opção por agente. Basta o `TAVILY_API_KEY` estar no `apps/api/.env`; sem a chave, o chat funciona exatamente como hoje (sem ferramenta, sem instruções extras, um passo só).
- **Tavily por `fetch` direto**, sem o pacote `@tavily/ai-sdk`. Motivos: nenhuma dependência nova (a proteção de idade mínima do pnpm continua intacta), controle do tamanho do resultado e mensagens de erro em português.
- **Parâmetros fixos da busca:** `search_depth: "basic"` (1 crédito), `topic: "general"`, `max_results: 5`, `chunks_per_source: 2`, `include_answer: false`, `include_raw_content: false`. Cada `content` é cortado em 1.000 caracteres. Isso mantém a resposta pequena para os limites grátis (Groq: 8 mil tokens por minuto).
- **Loop:** no máximo 3 passos (`isStepCount(3)`). No último passo, `toolChoice: "none"` obriga o modelo a responder em texto.
- **Instruções:** quando a busca está ligada, o modelo recebe a data de hoje e o pedido de citar as fontes como links Markdown.
- **Histórico:** as partes de ferramenta de respostas antigas não voltam para o modelo, só o texto. Isso economiza tokens e evita o erro do Gemini 3 com chamadas de ferramenta antigas sem "assinatura de pensamento".
- **Falha da busca não derruba a resposta:** o erro vira resultado de ferramenta com mensagem em português, e o modelo responde mesmo assim.
- **Privacidade:** o Tavily pode usar as consultas para melhorar o serviço. Na fase de testes só entram dados de teste; o README avisa.

## Global Constraints

- Nenhuma dependência nova: não rode `pnpm add` nem mexa em `pnpm-lock.yaml`, `pnpm-workspace.yaml` ou na configuração `minimumReleaseAge`.
- A chave vem só de `process.env.TAVILY_API_KEY`, lida numa `useFactory` de DI (o `main.ts` já chama `process.loadEnvFile()`). Nunca vai para log, mensagem de erro, resposta HTTP ou browser. Nunca leia, imprima ou commite `apps/api/.env`.
- Logs da busca trazem só o status HTTP ou "rede"/"tempo esgotado", nunca a consulta nem o corpo da resposta (a consulta é conteúdo do usuário).
- Arquitetura da API: controller só HTTP, service com a lógica, repository só Prisma. Só `*.repository.ts` importa `PrismaService` (guardado por `apps/api/src/architecture.spec.ts`).
- Textos para o usuário em português, exatamente como estão no plano.
- Imports relativos da API terminam em `.js` (ESM), como no resto do código.
- Não inicie nem pare servidores, Postgres ou Docker. Não faça push nem merge.
- Um commit por tarefa, terminando com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ao fim de cada tarefa: `pnpm test`, `pnpm typecheck` e `pnpm lint` (raiz) passam. O lint tem 1 aviso antigo em `apps/app/src/components/ui/sidebar.tsx`; não mexa nele.
- Testes enxutos: só os listados no plano.

## Review Focus

1. **Modelo que pede a busca no último passo:** a resposta precisa sair em texto (garantido pelo `toolChoice: "none"`; teste na Tarefa 2).
2. **Tavily fora do ar, chave errada ou cota estourada:** o chat responde sem a busca, e a mensagem de erro não traz a chave nem o corpo do Tavily (testes na Tarefa 1).
3. **Conversa antiga com pesquisa, reaberta e continuada:** o histórico enviado ao modelo não tem partes de ferramenta (teste na Tarefa 2).
4. **URL de fonte com esquema estranho (`javascript:`):** o front só cria link para `http://` e `https://` (Tarefa 3).
5. **Sem `TAVILY_API_KEY`:** comportamento idêntico ao da Etapa 1; os 12 testes atuais do chat continuam passando sem mudança de asserção (Tarefa 2).

---

### Tarefa 1: contrato, backend Tavily e serviço de busca

**Arquivos:**
- Criar: `packages/contracts/src/web-search.ts`
- Modificar: `packages/contracts/src/index.ts` (adicionar `export * from "./web-search.js";`)
- Criar: `apps/api/src/web-search/search-backend.ts`
- Criar: `apps/api/src/web-search/tavily.backend.ts`
- Criar: `apps/api/src/web-search/web-search.service.ts`
- Criar: `apps/api/src/web-search/web-search.module.ts`
- Testes: `apps/api/src/web-search/tavily.backend.spec.ts`, `apps/api/src/web-search/web-search.service.spec.ts`

**Interfaces:**
- Produz (contracts):
  - `WEB_SEARCH_TOOL = "webSearch"` (const).
  - `webSearchInputSchema = z.object({ query: z.string().min(1).max(400).describe("O que pesquisar na web, em poucas palavras.") })`.
  - `webSearchResultSchema = z.object({ title: z.string(), url: z.string(), content: z.string() })`.
  - `webSearchOutputSchema = z.object({ results: z.array(webSearchResultSchema) })`.
  - Tipos `WebSearchInput`, `WebSearchResult`, `WebSearchOutput` (`z.infer`).
- Produz (API):
  - `search-backend.ts`: `export const SEARCH_BACKEND = Symbol("SEARCH_BACKEND");`, `export interface SearchBackend { search(query: string, abortSignal?: AbortSignal): Promise<WebSearchResult[]>; }`, `export class WebSearchError extends Error` (com `name = "WebSearchError"`).
  - `tavily.backend.ts`: `export class TavilyBackend implements SearchBackend` com `constructor(private readonly apiKey: string)`. Não é `@Injectable`; quem cria é a factory do módulo.
  - `web-search.service.ts`: `@Injectable() export class WebSearchService` com `constructor(@Inject(SEARCH_BACKEND) private readonly backend: SearchBackend | null)` e os métodos `tools(): ToolSet | undefined` e `instructions(now?: Date): string | undefined`.
  - `web-search.module.ts`: `WebSearchModule`, que exporta `WebSearchService`.

- [ ] **Passo 1: escrever os testes que falham**

`tavily.backend.spec.ts` (use `vi.stubGlobal("fetch", ...)` e `vi.unstubAllGlobals()` no `afterEach`, como em `apps/api/src/llm/llm.service.spec.ts`; silencie `Logger.prototype.warn` com `vi.spyOn`):

```ts
it("envia a busca ao Tavily e devolve título, url e conteúdo cortado", async () => {
  // fetch responde 200 com { results: [{ title: "T", url: "https://ex.test/a", content: "x".repeat(1500), score: 0.9 }] }
  const results = await new TavilyBackend("tvly-test").search("clima em SP");
  // fetch chamado com "https://api.tavily.com/search", method "POST"
  // headers: Authorization "Bearer tvly-test", "Content-Type" "application/json"
  // JSON.parse(body) toEqual { query: "clima em SP", search_depth: "basic", topic: "general",
  //   max_results: 5, chunks_per_source: 2, include_answer: false, include_raw_content: false }
  expect(results).toEqual([{ title: "T", url: "https://ex.test/a", content: "x".repeat(1000) }]);
});

it.each([
  [401, "A chave do Tavily foi recusada."],
  [429, "O limite de pesquisas do Tavily foi atingido."],
  [432, "O limite de pesquisas do Tavily foi atingido."],
  [433, "O limite de pesquisas do Tavily foi atingido."],
  [500, "A pesquisa na web falhou."],
])("HTTP %i vira WebSearchError com mensagem em português", async (status, message) => {
  // fetch responde `status` com corpo { detail: { error: "segredo tvly-test" } }
  const error = await new TavilyBackend("tvly-test").search("q").catch((e) => e);
  expect(error).toBeInstanceOf(WebSearchError);
  expect(error.message).toBe(message);
});

it("falha de rede vira WebSearchError genérico", async () => {
  // fetch rejeita com new TypeError("fetch failed")
  await expect(new TavilyBackend("tvly-test").search("q")).rejects.toThrow("A pesquisa na web falhou.");
});
```

`web-search.service.spec.ts`:

```ts
it("sem backend não oferece ferramenta nem instruções", () => {
  const service = new WebSearchService(null);
  expect(service.tools()).toBeUndefined();
  expect(service.instructions()).toBeUndefined();
});

it("com backend oferece webSearch, que devolve os resultados", async () => {
  const backend = { search: vi.fn().mockResolvedValue([{ title: "T", url: "https://ex.test", content: "C" }]) };
  const tools = new WebSearchService(backend).tools();
  // chame tools?.webSearch.execute?.({ query: "q" }, { toolCallId: "c1", messages: [] }) — ajuste o 2º argumento
  // ao tipo de ToolExecutionOptions do ai 7.1.1 instalado
  // espere { results: [{ title: "T", url: "https://ex.test", content: "C" }] } e backend.search chamado com "q"
});

it("instruções trazem a data de hoje e pedem as fontes", () => {
  const text = new WebSearchService({ search: vi.fn() }).instructions(new Date("2026-12-11T15:00:00Z"));
  expect(text).toContain("11 de dezembro de 2026");
  expect(text).toContain("webSearch");
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rode: `pnpm --filter ./apps/api exec vitest run src/web-search`
Esperado: FALHA, porque os módulos não existem.

- [ ] **Passo 3: implementar**

- `TavilyBackend.search`:
  - `POST https://api.tavily.com/search` com o corpo exato do teste e os dois headers.
  - Sinal: `AbortSignal.any([abortSignal, AbortSignal.timeout(15_000)])` quando houver `abortSignal`; senão, só o timeout.
  - Resposta OK: mapeia `results` para `{ title, url, content }`, com `content` cortado em 1.000 code points (`Array.from(content).slice(0, 1000).join("")`).
  - Status 401 → `WebSearchError("A chave do Tavily foi recusada.")`. Status 429, 432 ou 433 → `WebSearchError("O limite de pesquisas do Tavily foi atingido.")`. Outros status → `WebSearchError("A pesquisa na web falhou.")`.
  - `fetch` rejeitado: se o `abortSignal` do chamador estiver abortado, relance o erro original (é o usuário parando). Senão, `WebSearchError("A pesquisa na web falhou.")`.
  - Log `warn` de um `Logger("TavilyBackend")` a cada falha, com o texto exato `Falha na pesquisa web (Tavily): HTTP <status>`, ou `rede` ou `tempo esgotado` no lugar do status. Não logue a consulta nem o corpo.
- `WebSearchService.tools()`:
  - Sem backend → `undefined`.
  - Com backend → `{ [WEB_SEARCH_TOOL]: tool({ description, inputSchema: webSearchInputSchema, outputSchema: webSearchOutputSchema, execute: async ({ query }, { abortSignal }) => ({ results: await this.backend.search(query, abortSignal) }) }) }`.
  - `description`, exata: `"Pesquisa na internet. Use para fatos recentes, notícias, preços, documentação ou qualquer coisa que você não saiba com certeza. Devolve título, URL e trechos de cada página."`
- `WebSearchService.instructions(now = new Date())`:
  - Sem backend → `undefined`.
  - Com backend → este texto exato, com a data em `new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(now)`:
    `Hoje é <data>. Você tem a ferramenta webSearch para pesquisar na internet informações atuais ou que você não sabe com certeza. Quando usar resultados da pesquisa, cite as fontes no texto como links Markdown no formato [título](url).`
- `WebSearchModule`:
  - `providers: [{ provide: SEARCH_BACKEND, useFactory: () => { const key = process.env.TAVILY_API_KEY; return key ? new TavilyBackend(key) : null; } }, WebSearchService]`
  - `exports: [WebSearchService]`

- [ ] **Passo 4: rodar e ver passar**

Rode: `pnpm --filter ./apps/api exec vitest run src/web-search`, depois `pnpm test`, `pnpm typecheck` e `pnpm lint`.
Esperado: tudo passa.

- [ ] **Passo 5: commit**

```bash
git add packages/contracts/src apps/api/src/web-search
git commit -m "feat(api): ferramenta de pesquisa web com Tavily"
```

---

### Tarefa 2: chat em loop com a ferramenta

**Arquivos:**
- Modificar: `apps/api/src/conversations/chat.service.ts`
- Modificar: `apps/api/src/conversations/conversations.module.ts` (importar `WebSearchModule`)
- Modificar: `apps/api/.env.example` e `README.md`
- Teste: `apps/api/src/conversations/chat.service.spec.ts`

**Interfaces:**
- Consome: `WebSearchService.tools()`, `WebSearchService.instructions()` e `WEB_SEARCH_TOOL` da Tarefa 1.
- Produz: respostas gravadas cujas `parts` podem ter partes `tool-webSearch` (estados `output-available` ou `output-error`), além de `text` e `step-start`. A Tarefa 3 renderiza essas partes.

- [ ] **Passo 1: ajustar o `setup` do teste e escrever os testes que falham**

O `ChatService` ganha um 6º parâmetro, `webSearch: WebSearchService`. O `setup(model, webSearch?)` passa, por padrão, `{ tools: () => undefined, instructions: () => undefined }`. Assim os 12 testes atuais ficam iguais.

Para os testes novos, use um `WebSearchService` real com backend falso: `new WebSearchService({ search: vi.fn().mockResolvedValue([{ title: "T", url: "https://ex.test", content: "C" }]) })`. Os modelos são `MockLanguageModelV4` cujo `doStream` responde conforme o número da chamada. A parte de chamada de ferramenta é `{ type: "tool-call", toolCallId: "call1", toolName: "webSearch", input: JSON.stringify({ query: "clima" }) }`, seguida de um `finish` com `finishReason: { unified: "tool-calls", raw: "tool_calls" }`.

```ts
it("pesquisa web: chama a ferramenta e responde no passo seguinte", async () => {
  // 1ª chamada do modelo: tool-call webSearch; 2ª: text("Resposta") + finish()
  // service.reply(...) e readAll
  // model.doStreamCalls tem 2 chamadas; streamedText(chunks) === "Resposta"
  // o prompt da 1ª chamada começa com uma mensagem "system" que contém "webSearch"
  // backend.search chamado com "clima"
  // a resposta gravada (recorded(llmCalls)).reply.parts contém uma parte
  //   { type: "tool-webSearch", state: "output-available", output: { results: [{ title: "T", url: "https://ex.test", content: "C" }] } }
  //   e textOf(reply.parts) === "Resposta"
});

it("último passo: obriga a responder em texto", async () => {
  // o modelo devolve tool-call em toda chamada
  // model.doStreamCalls tem 3 chamadas
  // doStreamCalls[0].toolChoice toEqual { type: "auto" }; doStreamCalls[2].toolChoice toEqual { type: "none" }
});

it("histórico: partes de ferramenta antigas não vão para o modelo", async () => {
  // listLatest devolve: pergunta m1; resposta m2 com parts
  //   [{ type: "step-start" }, { type: "tool-webSearch", toolCallId: "old", state: "output-available",
  //      input: { query: "antiga" }, output: { results: [] } }, { type: "text", text: "Antes" }]
  //   e metadata { status: "completa" }; pergunta m3 "De novo" (request com id "m3")
  // o prompt da 1ª chamada não contém "antiga" nem "tool-call", e contém "Antes"
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rode: `pnpm --filter ./apps/api exec vitest run src/conversations/chat.service.spec.ts`
Esperado: os 3 testes novos FALHAM; os 12 antigos passam.

- [ ] **Passo 3: implementar no `chat.service.ts`**

- Constante no topo: `const MAX_STEPS = 3;`, com um comentário de uma linha dizendo que cada passo é uma chamada ao provedor (cota grátis).
- Injetar `private readonly webSearch: WebSearchService` como último parâmetro do construtor.
- Histórico: depois de `toUIMessage`, tirar das `parts` toda parte cujo `type` comece com `"tool-"` ou seja `"dynamic-tool"`. As partes `step-start` ficam; o `convertToModelMessages` ignora blocos vazios. Faça uma função pequena `withoutToolParts` no próprio arquivo, com um comentário de uma linha explicando o porquê (tokens e as assinaturas de pensamento do Gemini).
- No `streamText`, acrescentar:
  - `tools: this.webSearch.tools()`
  - `instructions: this.webSearch.instructions()`
  - `stopWhen: isStepCount(MAX_STEPS)`
  - `prepareStep: ({ stepNumber }) => stepNumber === MAX_STEPS - 1 ? { toolChoice: "none" } : undefined`
- Nada mais muda: `toUIMessageStream`, `decideOutcome`, gravação e metadata seguem iguais. O `textOf` já ignora as partes de ferramenta.
- No `conversations.module.ts`, acrescentar `WebSearchModule` aos `imports`.

- [ ] **Passo 4: documentação**

- `apps/api/.env.example`: no fim, acrescentar exatamente:
  ```
  # Pesquisa na web (opcional). Sem a chave, os agentes respondem sem pesquisar.
  # Crie em https://app.tavily.com (plano grátis: 1.000 buscas por mês)
  TAVILY_API_KEY=
  ```
- `README.md`: no passo 5 de "Como rodar", depois da frase das chaves dos provedores, acrescentar: `Para os agentes pesquisarem na web, preencha também TAVILY_API_KEY.` Na seção "Chaves", acrescentar um item: `Pesquisa na web: o Tavily pode usar as consultas para melhorar o serviço. Na fase de testes, não pesquise com dados da empresa.`

- [ ] **Passo 5: rodar e ver passar**

Rode: `pnpm test`, `pnpm typecheck` e `pnpm lint`.
Esperado: tudo passa; a API fica com 84 testes (71 antigos + 7 do Tavily + 3 do serviço + 3 do chat).

- [ ] **Passo 6: commit**

```bash
git add apps/api/src/conversations apps/api/.env.example README.md
git commit -m "feat(api): chat em loop com pesquisa web"
```

---

### Tarefa 3: mostrar a pesquisa no chat

**Arquivos:**
- Criar: `apps/app/src/features/chat/components/web-search-part.tsx`
- Modificar: `apps/app/src/features/chat/components/message-item.tsx`

**Interfaces:**
- Consome: `WEB_SEARCH_TOOL`, `webSearchInputSchema` e `webSearchOutputSchema` de `@central-agentes/contracts`; `isToolUIPart` e `getToolName` de `ai`.
- Produz: `export function WebSearchPart({ part }: { part: ToolUIPart })`, com `ToolUIPart` importado de `ai`. Ajuste o parâmetro genérico ao que o `ChatUIMessage` produz. Também `export function isWebSearchPart(part: ChatUIMessage["parts"][number]): part is ToolUIPart`.

- [ ] **Passo 1: implementar `web-search-part.tsx`**

Ícones de `lucide-react` (já é dependência). A consulta é `webSearchInputSchema.safeParse(part.input)`; se falhar, mostre o texto sem a consulta. Textos exatos, com aspas tipográficas “ ”:

- `input-streaming` ou `input-available`: uma linha `text-xs text-muted-foreground` com `SearchIcon` (`size-3.5 animate-pulse`) e o texto `Pesquisando na web: “<consulta>”`, ou `Pesquisando na web…` sem consulta.
- `output-available`: um `<details>` com `text-xs text-muted-foreground`.
  - O `<summary>` (`cursor-pointer`) tem `GlobeIcon` e o texto `Pesquisou na web: “<consulta>” · <n> fontes` (`1 fonte` no singular).
  - A lista vem de `webSearchOutputSchema.safeParse(part.output)`. Se falhar, mostre só o summary, com 0 fontes.
  - Cada fonte é um `<li>` com um link `<a href={url} target="_blank" rel="noopener noreferrer">` cujo texto é o `title` (ou o host, se o título estiver vazio), seguido do host em `text-muted-foreground/70`.
  - Só vira link a URL que casar com `/^https?:\/\//i`; as outras aparecem como texto puro. O host sai de `new URL(url).hostname` dentro de `try` (na falha, use a própria URL).
- `output-error`: uma linha com `TriangleAlertIcon` e `A pesquisa na web falhou.`
- Qualquer outro estado: `null`.
- `isWebSearchPart(part)`: `isToolUIPart(part) && getToolName(part) === WEB_SEARCH_TOOL`.

- [ ] **Passo 2: usar no `message-item.tsx`**

Só para o assistente:
- `const searches = message.parts.filter(isWebSearchPart);`
- Troque `if (message.role === "assistant" && !text) return null;` por `return null` só quando não houver texto **e** `searches.length === 0`.
- Dentro do `MessageContent` do assistente, renderize `searches.map((part) => <WebSearchPart key={part.toolCallId} part={part} />)` antes do `Streamdown`, e o `Streamdown` só quando houver `text`.

O resto fica como está: o "Pensando…" do `message-list.tsx` continua aparecendo até chegar texto.

- [ ] **Passo 3: verificar**

Rode: `pnpm typecheck`, `pnpm lint` e `pnpm build`.
Esperado: tudo passa, com o mesmo aviso antigo do `sidebar.tsx`.

- [ ] **Passo 4: commit**

```bash
git add apps/app/src/features/chat/components
git commit -m "feat(app): mostra a pesquisa web e as fontes no chat"
```

---

### Tarefa 4: último passo sem ferramenta, com os resultados em texto

**Por quê:** num teste com chave real, o `gemini-3.8-flash` pediu uma terceira busca no último passo em 4 de 5 respostas. Isso aconteceu mesmo com `toolChoice: "none"` e mesmo com `activeTools: []`. O SDK recusa a chamada com `AI_ToolChoiceViolationError` e a resposta sai vazia. O Groq e o Nemotron responderam normalmente. A correção: no último passo, o modelo não vê ferramenta nem chamadas de ferramenta antigas, só a conversa original e os resultados das buscas como texto.

**Arquivos:**
- Criar: `apps/api/src/web-search/search-digest.ts`
- Modificar: `apps/api/src/conversations/chat.service.ts` (o `prepareStep`)
- Testes: `apps/api/src/web-search/search-digest.spec.ts` e `apps/api/src/conversations/chat.service.spec.ts` (troca o teste "último passo: obriga a responder em texto")

**Interfaces:**
- Produz: `export const searchDigest = (steps: ReadonlyArray<{ toolResults: ReadonlyArray<{ toolName: string; output: unknown }> }>): string`. O `StepResult` do `ai` 7.1.1 é compatível com esse tipo; se não for, ajuste o tipo ao instalado, sem mudar o comportamento.

- [ ] **Passo 1: testes que falham**

`search-digest.spec.ts`:

```ts
it("junta os resultados das buscas numeradas e pede a resposta", () => {
  const text = searchDigest([
    { toolResults: [{ toolName: "webSearch", output: { results: [{ title: "T1", url: "https://a.test", content: "C1" }] } }] },
    { toolResults: [{ toolName: "webSearch", output: { results: [{ title: "T2", url: "https://b.test", content: "C2" }] } }] },
  ]);
  expect(text).toBe(
    "Resultados das pesquisas na web que você já fez:\n\n[1] T1\nhttps://a.test\nC1\n\n[2] T2\nhttps://b.test\nC2\n\nResponda agora à minha pergunta usando esses resultados, sem pesquisar de novo, e cite as fontes como links Markdown no formato [título](url).",
  );
});

it("sem resultados pede a resposta com o que o modelo sabe", () => {
  expect(searchDigest([{ toolResults: [] }])).toBe(
    "As pesquisas na web não trouxeram resultados. Responda agora à minha pergunta com o que você sabe, sem pesquisar de novo, e avise que não conseguiu confirmar na web.",
  );
});
```

No `chat.service.spec.ts`, substitua o teste "último passo: obriga a responder em texto" por:

```ts
it("último passo: responde sem ferramenta, com os resultados em texto", async () => {
  // o modelo devolve tool-call webSearch nas 2 primeiras chamadas e text("Resposta") + finish() na 3ª
  // model.doStreamCalls tem 3 chamadas; streamedText(chunks) === "Resposta"
  // a 3ª chamada não tem ferramentas (doStreamCalls[2].tools vazio ou undefined)
  // o prompt da 3ª chamada não tem mensagem com role "tool"
  // a última mensagem do prompt da 3ª chamada é "user" e contém "Resultados das pesquisas na web" e "https://ex.test"
});
```

- [ ] **Passo 2: rodar e ver falhar**

Rode: `pnpm --filter ./apps/api exec vitest run src/web-search src/conversations/chat.service.spec.ts`
Esperado: os 2 testes do digest e o teste novo do último passo FALHAM.

- [ ] **Passo 3: implementar**

- `searchDigest`:
  - Percorre `steps` → `toolResults` com `toolName === WEB_SEARCH_TOOL`, e valida cada `output` com `webSearchOutputSchema.safeParse`; o que não validar é ignorado.
  - Numera todos os resultados em sequência e monta o texto exato dos testes.
  - Sem nenhum resultado, devolve o texto exato do 2º teste.
- No `chat.service.ts`, o `prepareStep` do último passo passa a ser:
  ```ts
  prepareStep: ({ stepNumber, steps, initialMessages }) =>
    stepNumber === MAX_STEPS - 1
      ? {
          activeTools: [],
          toolChoice: "none",
          messages: [...initialMessages, { role: "user", content: searchDigest(steps) }],
        }
      : undefined,
  ```
  - Comentário de uma linha acima: o Gemini 3 insiste em pesquisar quando vê chamadas antigas, então o último passo só recebe a conversa e os resultados em texto.
- Nada mais muda. As partes de ferramenta dos passos anteriores continuam na resposta gravada e aparecem no front.

- [ ] **Passo 4: rodar e ver passar**

Rode: `pnpm test`, `pnpm typecheck` e `pnpm lint`.
Esperado: tudo passa; a API fica com 86 testes.

- [ ] **Passo 5: commit**

```bash
git add apps/api/src/web-search apps/api/src/conversations docs/plans/2026-12-11-etapa-2-pesquisa-web.md
git commit -m "fix(api): último passo da pesquisa web sem ferramenta, com resultados em texto"
```
