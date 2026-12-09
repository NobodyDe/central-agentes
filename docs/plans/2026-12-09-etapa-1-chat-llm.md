# Etapa 1, agente ligado a uma LLM com chat de texto: plano de implementação

> **Para agentes executores:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** criar e editar agentes com um modelo grátis e conversar com eles num chat com resposta em streaming, com conversas, mensagens e chamadas à LLM gravadas no Postgres.

**Arquitetura:**
- **API:** Nest dividido em módulos `llm`, `users`, `agents`, `conversations` e `health`. Em cada módulo, o controller cuida do HTTP, o service da lógica e o repository das consultas Prisma puras.
- **LLM:** Vercel AI SDK 7.1 (`streamText` + `toUIMessageStream`), com um registro de provedores (OpenRouter, Groq, Google) montado a partir das chaves do `.env`.
- **Front:** `useChat` com `DefaultChatTransport`, mandando só a última mensagem do usuário.

**Stack:** Node 24, pnpm 11.25, NestJS 12.6 (Express), Prisma 6.19.3, PostgreSQL, Zod 4, `ai` 7.1, `@ai-sdk/react` 4, `@openrouter/ai-sdk-provider` 3.1, `@ai-sdk/groq` 4, `@ai-sdk/google` 4, React 19.3, React Router 8, TanStack Query 5, React Hook Form 7, shadcn, Streamdown 2, Vitest 5.

**Spec:** [docs/specs/2026-12-09-etapa-1-chat-llm-design.md](../specs/2026-12-09-etapa-1-chat-llm-design.md). Leia junto com este plano. As seções citadas como "spec §N" são dele.

## Restrições globais

- Raiz: `central-agentes/`. Tudo é ESM. Imports relativos na API e nos contratos levam extensão `.js`.
- Versões (versões maduras: a proteção de idade mínima do pnpm 11 recusou as mais novas):
  - `ai` entra no `catalog` do `pnpm-workspace.yaml` como `^7.1.1`, e api e app usam `"ai": "catalog:"`;
  - `@ai-sdk/react ^4.0.196`, `@openrouter/ai-sdk-provider ^3.1.0`, `@ai-sdk/groq ^4.0.91`, `@ai-sdk/google ^4.0.133`;
  - `react-hook-form ^7.93.0`, `@hookform/resolvers ^7.0.12`, `streamdown ^2.8.1`.
- **AI SDK 7.1, nada obsoleto** (spec §5):
  - `instructions` em vez de `system`;
  - `onEnd` em vez de `onFinish`;
  - `onStepEnd` em vez de `onStepFinish`;
  - funções avulsas `toUIMessageStream({ stream: result.stream })` e `pipeUIMessageStreamToResponse({ response, stream })`, nunca os métodos do `result`;
  - `await convertToModelMessages(...)`.
- **Arquitetura da API (decisão do Henrique):**
  - controller: só HTTP;
  - service: lógica. Nunca importa `PrismaService` nem repository de outro módulo;
  - repository: só consultas Prisma, sem regra e sem exceção HTTP. É a única camada que importa `PrismaService`.
- **Chaves:**
  - só em `apps/api/.env`: `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`;
  - lidas na injeção de dependência, nunca no topo de um módulo. O `process.loadEnvFile()` do `main.ts` roda depois dos imports;
  - nunca em resposta, log ou mensagem de erro.
- Contratos: só Zod, sem depender do `ai`.
- Nomes iguais na API: `MessageStatus`, `MessageRole` e `LlmCallStatus` são os enums do Prisma. O tipo `MessageStatus` dos contratos tem os mesmos valores; quando os dois aparecerem no mesmo arquivo, importar o dos contratos com alias.
- Só arquivos em `apps/api/src/llm/` importam pacotes de provedor (`@ai-sdk/groq`, `@ai-sdk/google`, `@openrouter/ai-sdk-provider`).
- Textos da interface e mensagens de erro em português, copiados da spec quando ela fixa o texto.
- Nenhum teste automático chama provedor real.
- Commits:
  - em português, com prefixo convencional (`feat:`, `chore:`, `refactor:`, `test:`);
  - mensagem termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - `.env` nunca entra; um commit por tarefa.
- O Docker precisa estar no ar (`docker compose up -d`) para migração e para subir a API.

## Foco de revisão

Situações que a spec implica, nenhuma tarefa cobre por acidente e que mais devem pegar quem usar:

1. **Chave do provedor inválida ou revogada (401/403)**, comum porque cada pessoa cria as próprias chaves. A mensagem precisa ser clara: "A chave do provedor foi recusada. Confira o .env da API." Teste na Tarefa 4 (`llm-errors.spec.ts`).
2. **Modelo do agente saiu do catálogo**, porque os modelos grátis somem. O chat responde 422 sem gravar nada, e o formulário do agente mostra o modelo atual como "(indisponível)". Teste na Tarefa 7 (caso 8) e verificação na Tarefa 8.
3. **Mensagem só com espaços ou com mais de 20.000 caracteres:** rejeitada pelo contrato, e o botão de enviar fica desabilitado. Teste na Tarefa 1 (`chat.spec.ts`).
4. **Id de mensagem já usado em outra conversa:** 409, sem gravar nada. Teste na Tarefa 7 (caso 6).
5. **Provedor cai no meio da resposta:** o trecho é gravado com `status: erro` e não volta como histórico. Teste na Tarefa 7 (casos 3 e 7).

---

### Tarefa 0: preparar o repositório

O trabalho do front ainda não commitado (barra lateral, páginas, layout, `index.html`, `index.css`, `package.json` do app, lockfile) e o `process.loadEnvFile()` em `apps/api/src/main.ts` não fazem parte desta etapa.

- [ ] **Passo 0.1:** perguntar ao Henrique se esse trabalho está pronto para virar um commit próprio. **Não seguir sem a resposta.**
- [ ] **Passo 0.2:** se sim, commitar só esses arquivos, com `feat(app): layout com barra lateral e páginas iniciais`.
- [ ] **Passo 0.3:** criar a branch `feat/etapa-1-chat-llm` a partir daí. Confirmar que `git status` está limpo.

---

### Tarefa 1: contratos da etapa 1

**Arquivos:**
- Criar: `packages/contracts/src/models.ts`, `agents.ts`, `conversations.ts`, `chat.ts`, `chat.spec.ts`, `agents.spec.ts`.
- Modificar:
  - `packages/contracts/src/index.ts`: reexportar tudo;
  - `packages/contracts/package.json`: `vitest: "catalog:"` em devDependencies e script `"test": "vitest run"`;
  - `packages/contracts/tsconfig.json`: `"exclude": ["src/**/*.spec.ts"]`;
  - `pnpm-workspace.yaml`: `ai: ^7.1.1` no catalog.

**Interfaces (produz):**
- `models.ts`:
  - `providerIdSchema = z.enum(["openrouter", "groq", "google"])`, tipo `ProviderId`;
  - `modelOptionSchema = { id: string, label: string, provider: ProviderId, free: boolean, available: boolean }`, tipo `ModelOption`.
- `agents.ts`:
  - `agentSchema = { id, name, description: string | null, modelId, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime() }`, tipo `Agent`;
  - `createAgentSchema = { name: z.string().trim().min(1).max(80), description: z.string().trim().max(500).optional(), modelId: z.string().min(1) }`, tipo `CreateAgentInput`;
  - `updateAgentSchema = createAgentSchema.partial()`, tipo `UpdateAgentInput`.
- `conversations.ts`:
  - `conversationSummarySchema = { id, agentId, agentName, title: string | null, lastMessagePreview: string | null, updatedAt: z.iso.datetime() }`, tipo `ConversationSummary`;
  - `createConversationSchema = { agentId: z.string().min(1) }`, tipo `CreateConversationInput`.
- `chat.ts`:
  - `MAX_MESSAGE_LENGTH = 20_000` e `HISTORY_LIMIT = 20`;
  - `messageStatusSchema = z.enum(["completa", "interrompida", "erro"])`, tipo `MessageStatus`;
  - `usageSummarySchema = { inputTokens?, outputTokens?, totalTokens? }` (inteiros ≥ 0), tipo `UsageSummary`;
  - `messageMetadataSchema = { status?: MessageStatus, model?: string, usage?: UsageSummary }`, tipo `MessageMetadata`;
  - `userTextMessageSchema`:
    - `id` casa com `/^[A-Za-z0-9_-]{1,64}$/`;
    - `role: z.literal("user")`;
    - `parts`: tupla de exatamente uma parte `{ type: z.literal("text"), text }`, com `text` de até `MAX_MESSAGE_LENGTH` caracteres e não vazio depois de `trim()`;
    - `metadata: z.unknown().optional()`;
  - `chatTriggerSchema = z.enum(["submit-message", "regenerate-message"])`;
  - `chatRequestSchema = { message: userTextMessageSchema, trigger: chatTriggerSchema }`, tipo `ChatRequest`;
  - `chatMessageSchema = { id, role: z.enum(["user", "assistant"]), parts: z.array(z.looseObject({ type: z.string() })), metadata: messageMetadataSchema.optional() }`, tipo `ChatMessage`.

- [ ] **Passo 1.1: escrever os testes que falham**

`chat.spec.ts`:
- `aceita mensagem de texto válida`: `chatRequestSchema.parse({ message: { id: "abc_123", role: "user", parts: [{ type: "text", text: "Olá" }] }, trigger: "submit-message" })` não lança.
- `rejeita texto só com espaços`: `text: "   "` → `safeParse(...).success === false`.
- `aceita 20.000 caracteres e rejeita 20.001`: `"a".repeat(20_000)` passa; `"a".repeat(20_001)` falha.
- `rejeita papel assistant`, `rejeita duas partes`, `rejeita id com espaço` (`"a b"`): todos `success === false`.
- `metadata aceita status e uso`: `messageMetadataSchema.parse({ status: "interrompida", usage: { inputTokens: 3 } })` devolve o mesmo objeto.

`agents.spec.ts`:
- `apara o nome`: `createAgentSchema.parse({ name: "  Redator  ", modelId: "groq:x" }).name === "Redator"`.
- `rejeita nome vazio e nome com 81 caracteres`.
- `update aceita só o modelo`: `updateAgentSchema.parse({ modelId: "groq:x" })` não lança.

- [ ] **Passo 1.2:** rodar `pnpm --filter @central-agentes/contracts test`. Esperado: FAIL, módulos não existem.
- [ ] **Passo 1.3:** implementar os quatro arquivos com as interfaces acima e reexportar em `index.ts`.
- [ ] **Passo 1.4:** rodar `pnpm --filter @central-agentes/contracts test` e `pnpm --filter @central-agentes/contracts build`. Esperado: PASS, e `dist/` sem arquivos `.spec`.
- [ ] **Passo 1.5:** commit `feat(contracts): schemas de modelos, agentes, conversas e chat`.

---

### Tarefa 2: health no padrão service/repository e guarda de arquitetura

**Arquivos:**
- Criar: `apps/api/src/health/health.repository.ts`, `health.service.ts`, `health.service.spec.ts`, `apps/api/src/architecture.spec.ts`.
- Modificar: `apps/api/src/health/health.controller.ts`, `health.module.ts`.
- Remover: `apps/api/src/health/health.controller.spec.ts`. Os casos passam para `health.service.spec.ts`.

**Interfaces (produz):**
- `HealthRepository.ping(): Promise<void>` (`SELECT 1`).
- `HealthService.check(): Promise<HealthResponse>`.
- `HealthController` só chama `HealthService.check()`.

- [ ] **Passo 2.1: escrever os testes que falham**

`health.service.spec.ts`: os mesmos dois casos do teste atual, agora sobre `HealthService` com um `HealthRepository` falso:
- `ping` resolve → resposta passa em `healthResponseSchema`;
- `ping` rejeita com `"db down"` → `check()` rejeita com `"db down"`.

`architecture.spec.ts` lê todos os `.ts` de `apps/api/src` (exceto `*.spec.ts`) e verifica:
- `só repositories importam PrismaService`: todo arquivo que importa `prisma.service` termina em `.repository.ts` ou está em `src/prisma/`;
- `controllers não importam repositories`: nenhum `*.controller.ts` importa de `*.repository`;
- `só o módulo llm importa provedores`: nenhum arquivo fora de `src/llm/` importa `@ai-sdk/groq`, `@ai-sdk/google` ou `@openrouter/ai-sdk-provider`.

- [ ] **Passo 2.2:** rodar `pnpm --filter @central-agentes/api test`. Esperado: FAIL. O service não existe, e a guarda acusa `health.controller.ts`.
- [ ] **Passo 2.3:** criar repository e service, trocar o controller para usar o service e registrar os dois no `HealthModule`.
- [ ] **Passo 2.4:** rodar `pnpm --filter @central-agentes/api test`. Esperado: PASS.
- [ ] **Passo 2.5:** subir a API (`pnpm dev`) e chamar `curl http://localhost:3000/api/health`. Esperado: `{"status":"ok"}`.
- [ ] **Passo 2.6:** commit `refactor(api): health com service e repository e guarda de arquitetura`.

---

### Tarefa 3: banco da etapa 1 e usuário atual

**Arquivos:**
- Modificar:
  - `apps/api/prisma/schema.prisma`: modelos da spec §6.3;
  - `apps/api/package.json`: script `"db:migrate": "prisma migrate dev"`;
  - `apps/api/src/app.module.ts`.
- Criar:
  - `apps/api/prisma/migrations/<timestamp>_etapa_1_chat/` (gerado);
  - `apps/api/src/users/users.repository.ts`, `current-user.service.ts`, `current-user.service.spec.ts`, `users.module.ts`.

**Schema (decisões fixadas):**
- Modelos `User`, `Agent`, `Conversation`, `Message`, `LlmCall`. Tabelas `users`, `agents`, `conversations`, `messages`, `llm_calls` via `@@map`, e colunas em snake_case via `@map`.
- IDs `String @id @default(uuid(7))`, exceto `Message.id`, que é `String @id` sem default: o id vem do `useChat` ou da API.
- Enums Prisma:
  - `MessageRole { user assistant }`;
  - `MessageStatus { completa interrompida erro }`;
  - `LlmCallStatus { ok interrompida erro }`.
- `Message`:
  - `parts Json` e `metadata Json?`;
  - `createdAt @db.Timestamptz(3)`;
  - `@@index([conversationId, createdAt])`.
- `LlmCall`:
  - todos os campos da spec §6.3, com tokens `Int?`;
  - `messageId String? @unique`, relação com `onDelete: SetNull`.
- `Conversation.updatedAt @updatedAt`; índice `@@index([userId, updatedAt])`.

**Interfaces (produz):**
- `UsersRepository.upsertByEmail(data: { email: string; name: string }): Promise<User>`.
- `CurrentUserService implements OnModuleInit`:
  - `onModuleInit()` garante o usuário de teste `{ email: "teste@central.local", name: "Usuário de teste" }`. É o "seed" da spec, feito ao subir a API, o que dispensa um passo manual;
  - `userId(): string` lança `Error("Usuário atual ainda não carregado")` se chamado antes.
- `UsersModule` exporta `CurrentUserService`.

- [ ] **Passo 3.1: escrever o teste que falha** em `current-user.service.spec.ts`:
  - `cria ou acha o usuário de teste ao iniciar`: o repository falso recebe `{ email: "teste@central.local", name: "Usuário de teste" }` e devolve `{ id: "u1" }`; depois de `onModuleInit()`, `userId() === "u1"`;
  - `lança antes de iniciar`.
- [ ] **Passo 3.2:** rodar os testes da API. Esperado: FAIL.
- [ ] **Passo 3.3:** escrever o `schema.prisma` e rodar `pnpm --filter @central-agentes/api exec prisma migrate dev --name etapa_1_chat`. Esperado: migração criada e aplicada, client gerado.
- [ ] **Passo 3.4:** implementar repository, service e módulo, e importar `UsersModule` no `AppModule`.
- [ ] **Passo 3.5:** rodar os testes da API (incluindo a guarda de arquitetura). Esperado: PASS.
- [ ] **Passo 3.6:** commit `feat(api): tabelas da etapa 1 e usuário de teste`.

---

### Tarefa 4: módulo `llm` (catálogo, provedores, erros)

**Arquivos:**
- Criar em `apps/api/src/llm/`: `model-catalog.ts`, `provider-keys.ts`, `llm-errors.ts`, `llm.service.ts`, `models.controller.ts`, `llm.module.ts`, `llm-errors.spec.ts`, `llm.service.spec.ts`.
- Modificar:
  - `apps/api/package.json`: `ai: catalog:`, `@openrouter/ai-sdk-provider`, `@ai-sdk/groq`, `@ai-sdk/google`;
  - `apps/api/.env.example`: as três variáveis vazias, cada uma com um comentário do link de onde criar a chave:
    - https://openrouter.ai/settings/keys
    - https://console.groq.com/keys
    - https://aistudio.google.com/apikey
  - `app.module.ts`.

**Interfaces (produz):**
- `model-catalog.ts`:
  - `type CatalogModel = { id: string; label: string; provider: ProviderId }`;
  - `MODEL_CATALOG: readonly CatalogModel[]`;
  - `parseModelId(modelId: string): { provider: string; model: string }`, que separa no primeiro `:`.
- `provider-keys.ts`:
  - `PROVIDER_KEYS` (token de injeção);
  - `type ProviderKeys = Partial<Record<ProviderId, string>>`;
  - `readProviderKeys(env: NodeJS.ProcessEnv): ProviderKeys`. String vazia conta como ausente.
- `llm-errors.ts`:
  - `type LlmErrorCode = "rate_limit" | "invalid_key" | "model_unavailable" | "context_too_long" | "provider_unavailable" | "unknown"`;
  - `type LlmFailure = { code: LlmErrorCode; message: string }`;
  - `class ModelUnavailableError extends Error { modelId: string }`;
  - `LLM_ERROR_MESSAGES: Record<LlmErrorCode, string>`;
  - `toLlmFailure(error: unknown): LlmFailure`.
- `LlmService` (construtor recebe `@Inject(PROVIDER_KEYS) keys: ProviderKeys`):
  - `listModels(): ModelOption[]`;
  - `isAvailable(modelId: string): boolean`;
  - `getModel(modelId: string): LanguageModel` lança `ModelUnavailableError` se o id não estiver no catálogo ou o provedor não tiver chave;
  - `describeError(error: unknown): LlmFailure`.
- `ModelsController`: `GET /models` → `listModels()`.
- `LlmModule` provê `PROVIDER_KEYS` com `useFactory: () => readProviderKeys(process.env)` e exporta `LlmService`.

**Valores fixados:**

`LLM_ERROR_MESSAGES`:

| Código | Mensagem |
|---|---|
| `rate_limit` | "Este modelo grátis atingiu o limite agora. Tente outro modelo ou mais tarde." |
| `invalid_key` | "A chave do provedor foi recusada. Confira o .env da API." |
| `model_unavailable` | "Este modelo não está mais disponível. Troque o modelo do agente." |
| `context_too_long` | "Esta conversa ficou longa demais para este modelo. Comece um chat novo ou troque o modelo." |
| `provider_unavailable` | "O provedor não respondeu. Tente de novo." |
| `unknown` | "Algo deu errado ao gerar a resposta. Tente de novo." |

Regras de `toLlmFailure`, nesta ordem:

1. `RetryError.isInstance(e)`: avaliar `e.lastError` no lugar do erro.
2. `ModelUnavailableError` ou `NoSuchModelError`: `model_unavailable`.
3. `APICallError.isInstance(e)`, pelo status:
   - 429 → `rate_limit`;
   - 401 ou 403 → `invalid_key`;
   - 404 → `model_unavailable`;
   - 413, ou 400 com `message`/`responseBody` casando `/context|too long|maximum.*tokens|token limit/i` → `context_too_long`;
   - 500 ou mais → `provider_unavailable`.
4. Erro com `name` `AbortError`/`TimeoutError`, ou `cause.code` em `ECONNREFUSED`, `ENOTFOUND`, `ETIMEDOUT`: `provider_unavailable`.
5. O resto: `unknown`.

Registro: montado no construtor com `createProviderRegistry`, só com os provedores que têm chave (`createOpenRouter`, `createGroq`, `createGoogleGenerativeAI`).

Catálogo: um ou dois modelos por provedor. **Confirmar os ids no dia**, na lista de modelos de cada provedor, porque a lista grátis muda. Ponto de partida:
- `openrouter:moonshotai/kimi-k2.6:free` (Kimi K2.6);
- `openrouter:minimax/minimax-m2.5:free` (MiniMax M2.5);
- `groq:openai/gpt-oss-120b`;
- um Gemini Flash atual em `google:`.

- [ ] **Passo 4.1: escrever os testes que falham**

`llm-errors.spec.ts`, em tabela, com `new APICallError({ message, url: "https://x", requestBodyValues: {}, statusCode, responseBody })`:

| Entrada | Código esperado |
|---|---|
| 429 | `rate_limit` |
| 401 | `invalid_key` |
| 403 | `invalid_key` |
| 404 | `model_unavailable` |
| 400 com `"maximum context length exceeded"` | `context_too_long` |
| 503 | `provider_unavailable` |
| `RetryError` cujo `lastError` é 429 | `rate_limit` |
| `new ModelUnavailableError("x:y")` | `model_unavailable` |
| `new Error("boom")` | `unknown` |

E mais: cada `message` é exatamente `LLM_ERROR_MESSAGES[code]`, e nenhuma mensagem contém o texto do erro original.

`llm.service.spec.ts`:
- `listModels marca disponível só quem tem chave`: com `{ groq: "k" }`, os modelos `groq:` têm `available: true` e os outros `false`; todos `free: true`.
- `getModel lança ModelUnavailableError para id fora do catálogo` e `para provedor sem chave`.
- `getModel devolve o modelo do provedor configurado`: com `{ groq: "k" }`, o `modelId` do modelo retornado é a parte depois de `groq:`. Não faz chamada de rede.
- `parseModelId separa no primeiro ':'`: `"openrouter:a/b:free"` → `{ provider: "openrouter", model: "a/b:free" }`.

- [ ] **Passo 4.2:** rodar os testes da API. Esperado: FAIL.
- [ ] **Passo 4.3:** instalar as dependências e implementar os arquivos com as interfaces acima. Importar `LlmModule` no `AppModule`.
- [ ] **Passo 4.4:** rodar os testes da API. Esperado: PASS.
- [ ] **Passo 4.5:** com uma chave em `apps/api/.env`, subir a API e chamar `curl http://localhost:3000/api/models`. Esperado: só os modelos do provedor com chave aparecem com `available: true`.
- [ ] **Passo 4.6:** commit `feat(api): módulo llm com catálogo de modelos grátis`.

---

### Tarefa 5: módulo `agents`

**Arquivos:**
- Criar em `apps/api/src/agents/`: `agents.repository.ts`, `agents.service.ts`, `agents.service.spec.ts`, `agents.controller.ts`, `agents.module.ts`.
- Modificar:
  - `apps/api/src/main.ts`: `app.useGlobalPipes(new StandardSchemaValidationPipe())`;
  - `app.module.ts`.

**Interfaces:**
- Consome: `LlmService.isAvailable`, `CurrentUserService.userId()`, os schemas e tipos `Agent`/`CreateAgentInput`/`UpdateAgentInput` dos contratos.
- Produz:
  - `AgentsRepository` (devolve o tipo `Agent` do Prisma):
    - `listByOwner(ownerId: string)`;
    - `findById(id: string)`;
    - `create(data: { name: string; description: string | null; modelId: string; ownerId: string })`;
    - `update(id: string, data: { name?: string; description?: string | null; modelId?: string })`.
  - `AgentsService`, exportado pelo `AgentsModule`:
    - `list(): Promise<Agent[]>`;
    - `get(id: string): Promise<Agent>`. Lança `NotFoundException("Agente não encontrado.")` se não existir ou não for do usuário atual;
    - `create(input: CreateAgentInput): Promise<Agent>`;
    - `update(id: string, input: UpdateAgentInput): Promise<Agent>`.
    - Modelo indisponível: `UnprocessableEntityException("Modelo indisponível: <modelId>.")`.
    - Descrição vazia ou ausente vira `null`. Datas viram ISO.
  - `AgentsController`:
    - `GET /agents`;
    - `POST /agents` com `@Body({ schema: createAgentSchema })`;
    - `GET /agents/:id`;
    - `PATCH /agents/:id` com `@Body({ schema: updateAgentSchema })`.

- [ ] **Passo 5.1: escrever os testes que falham** em `agents.service.spec.ts`, com repository e `LlmService` falsos e o usuário atual `"u1"`:
  - `create rejeita modelo indisponível sem gravar`: lança `UnprocessableEntityException`, e `repo.create` não é chamado;
  - `create grava com dono atual e descrição null`: com `description` ausente e com `""`, `repo.create` recebe `{ ownerId: "u1", description: null, ... }`;
  - `get dá 404 para agente de outro dono`;
  - `update só valida o modelo quando ele vem`: `update(id, { name: "X" })` não chama `isAvailable`;
  - `list devolve datas ISO`: `createdAt` passa em `z.iso.datetime()`.
- [ ] **Passo 5.2:** rodar os testes da API. Esperado: FAIL.
- [ ] **Passo 5.3:** implementar repository, service, controller e módulo, e registrar o pipe global no `main.ts`.
- [ ] **Passo 5.4:** rodar os testes da API. Esperado: PASS.
- [ ] **Passo 5.5:** com a API no ar:
  - `curl -X POST localhost:3000/api/agents -H 'content-type: application/json' -d '{}'` → 400;
  - o mesmo com `{"name":"Teste","modelId":"<id disponível>"}` → 201 com o agente;
  - `GET /api/agents` lista o agente.
- [ ] **Passo 5.6:** commit `feat(api): cadastro de agentes`.

---

### Tarefa 6: módulo `conversations` (conversas e histórico)

**Arquivos:**
- Criar em `apps/api/src/conversations/`: `conversations.repository.ts`, `messages.repository.ts`, `message-text.ts`, `message-text.spec.ts`, `conversations.service.ts`, `conversations.service.spec.ts`, `conversations.controller.ts`, `conversations.module.ts`.
- Modificar: `app.module.ts`.

**Interfaces:**
- Consome: `AgentsService.get`, `CurrentUserService.userId()`.
- Produz:
  - `ConversationsRepository`:
    - `listByUser(userId)`: conversas com `agent.name` e a última mensagem, por `updatedAt desc`;
    - `create(data: { agentId: string; userId: string })`;
    - `findForUser(id: string, userId: string)`: com `agent` incluído, ou `null`;
    - `setTitleIfEmpty(id: string, title: string): Promise<void>`.
  - `MessagesRepository`:
    - `listByConversation(conversationId)`: por `createdAt asc`;
    - `listLatest(conversationId: string, options: { limit: number; excludeStatuses: MessageStatus[] })`: as `limit` mais recentes, devolvidas em ordem `asc`;
    - `findById(id: string)`;
    - `create(data: { id: string; conversationId: string; role: MessageRole; parts: Prisma.InputJsonValue; status: MessageStatus })`;
    - `deleteAssistantAfter(conversationId: string, after: Date): Promise<number>`.
  - `message-text.ts`:
    - `textOf(parts: unknown): string`: junta as partes `text`;
    - `titleFrom(text: string): string`: espaços colapsados, corta em 60 caracteres com `…`;
    - `previewOf(parts: unknown): string | null`: até 120 caracteres; `null` sem texto.
  - `ConversationsService`:
    - `list(): Promise<ConversationSummary[]>`;
    - `create(input: CreateConversationInput): Promise<ConversationSummary>`;
    - `getMessages(id: string): Promise<ChatMessage[]>`. Lança `NotFoundException("Conversa não encontrada.")` e põe o `status` da coluna em `metadata.status`.
  - `ConversationsController`:
    - `GET /conversations`;
    - `POST /conversations` com `@Body({ schema: createConversationSchema })`;
    - `GET /conversations/:id/messages`.

- [ ] **Passo 6.1: escrever os testes que falham**

`message-text.spec.ts`:
- `titleFrom("  Olá   mundo ")` → `"Olá mundo"`;
- texto de 80 caracteres → 60 caracteres terminando em `"…"`;
- `previewOf([{ type: "step-start" }])` → `null`.

`conversations.service.spec.ts`:
- `create propaga 404 de agente inexistente` (o `AgentsService` falso lança `NotFoundException`);
- `getMessages dá 404 para conversa de outro usuário`;
- `getMessages põe o status da coluna em metadata.status`: a linha com `status: "interrompida"` e `metadata: { model: "groq:x" }` vira `metadata: { model: "groq:x", status: "interrompida" }`;
- `list monta o resumo`: `agentName`, `lastMessagePreview` vindo de `previewOf` e `updatedAt` ISO.

- [ ] **Passo 6.2:** rodar os testes da API. Esperado: FAIL.
- [ ] **Passo 6.3:** implementar os arquivos e importar `ConversationsModule` (que importa `AgentsModule`, `UsersModule` e `LlmModule`).
- [ ] **Passo 6.4:** rodar os testes da API. Esperado: PASS.
- [ ] **Passo 6.5:** com a API no ar, `POST /api/conversations` com o id do agente da Tarefa 5 → 201. Depois `GET /api/conversations/<id>/messages` → `[]`.
- [ ] **Passo 6.6:** commit `feat(api): conversas e histórico`.

---

### Tarefa 7: chat com streaming

**Arquivos:**
- Criar em `apps/api/src/conversations/`: `llm-calls.repository.ts`, `reply-outcome.ts`, `reply-outcome.spec.ts`, `chat.service.ts`, `chat.service.spec.ts`, `chat.controller.ts`.
- Modificar: `conversations.module.ts`.

**Interfaces:**
- Consome:
  - `LlmService.getModel`, `LlmService.describeError`, `parseModelId`, `LLM_ERROR_MESSAGES`, `ModelUnavailableError`;
  - os repositories da Tarefa 6, `titleFrom`, `textOf`;
  - `chatRequestSchema`, `messageMetadataSchema`, `HISTORY_LIMIT`.
- Produz:
  - `LlmCallsRepository.record(input: RecordLlmCallInput): Promise<void>`. Numa única `$transaction`:
    1. cria a mensagem de resposta, se `input.reply` vier;
    2. cria a linha de `llm_calls`, com `messageId` da resposta quando houver;
    3. atualiza `conversations.updated_at`.
  - `RecordLlmCallInput`:
    ```ts
    {
      conversationId: string; userId: string; agentId: string;
      provider: string; model: string;
      status: LlmCallStatus; errorCode: string | null;
      usage: {
        inputTokens?: number; outputTokens?: number; totalTokens?: number;
        reasoningTokens?: number; cachedInputTokens?: number;
      } | null;
      finishReason: string | null; durationMs: number;
      reply: {
        id: string; parts: Prisma.InputJsonValue;
        metadata: Prisma.InputJsonValue; status: MessageStatus;
      } | null;
    }
    ```
  - `reply-outcome.ts`: `decideOutcome(input: { failed: boolean; aborted: boolean; hasText: boolean }): { callStatus: LlmCallStatus; messageStatus: MessageStatus | null }`.
  - `ChatService.reply(conversationId: string, request: ChatRequest, abortSignal: AbortSignal): Promise<ReadableStream<UIMessageChunk>>`.
  - `ChatController`:
    - rota `POST /conversations/:id/chat`, com `@Body({ schema: chatRequestSchema })` e `@Res()` do Express;
    - liga um `AbortController` a `res.on("close")` quando `!res.writableFinished`;
    - chama `reply` e entrega com `pipeUIMessageStreamToResponse({ response: res, stream })`;
    - exceções lançadas antes do streaming (404, 409, 422) seguem pelo filtro padrão do Nest.

**`ChatService.reply`, nesta ordem** (spec §6.5, com uma mudança: o modelo é resolvido antes de gravar, para o 422 não deixar efeito colateral):

1. Conversa do usuário atual, senão `NotFoundException("Conversa não encontrada.")`.
2. `llm.getModel(agent.modelId)`. Se lançar `ModelUnavailableError`, responder `UnprocessableEntityException(LLM_ERROR_MESSAGES.model_unavailable)`.
3. `messages.findById(message.id)`:
   - existe em outra conversa, ou nesta com texto diferente → `ConflictException("Já existe uma mensagem com este id.")`;
   - existe nesta com o mesmo texto → não grava;
   - não existe → `create` com `role: user`, `status: completa`.
4. `trigger === "regenerate-message"` → `deleteAssistantAfter(conversationId, mensagemDoUsuario.createdAt)`.
5. `setTitleIfEmpty(conversationId, titleFrom(textOf(parts)))`.
6. Histórico:
   - `listLatest(conversationId, { limit: HISTORY_LIMIT, excludeStatuses: ["erro"] })`;
   - converter em `UIMessage[]`;
   - `validateUIMessages({ messages, metadataSchema: messageMetadataSchema })`;
   - `await convertToModelMessages(...)`.
7. `streamText({ model, messages, abortSignal })`, sem `instructions`.
8. `toUIMessageStream` com:
   - `originalMessages`: o histórico validado;
   - `generateMessageId: randomUUID`;
   - `messageMetadata`: na parte `finish`, guarda `part.totalUsage` e devolve `{ status: "completa", model: agent.modelId, usage }`;
   - `onError`: guarda `llm.describeError(error)` e devolve a `message` dele;
   - `onEnd({ responseMessage, isAborted, isCancelled })`:
     - aplica `decideOutcome` (`aborted = isAborted || isCancelled === true`; `hasText` = algum texto não vazio em `responseMessage.parts`);
     - chama `llmCalls.record`, com a duração medida desde o passo 7;
     - erro ao gravar vai para o `Logger` e nunca é relançado.

- [ ] **Passo 7.1: escrever os testes que falham**

`reply-outcome.spec.ts`, em tabela:

| `failed` | `aborted` | `hasText` | `callStatus` | `messageStatus` |
|---|---|---|---|---|
| false | false | true | `ok` | `completa` |
| false | true | true | `interrompida` | `interrompida` |
| false | true | false | `interrompida` | `null` |
| true | false | true | `erro` | `erro` |
| true | false | false | `erro` | `null` |

`chat.service.spec.ts`:
- Usar repositories falsos e um `LlmService` falso cujo `getModel` devolve um `MockLanguageModelV4` (de `ai/test`) com `simulateReadableStream`. O formato do `usage` do modelo de mentira está nos tipos de `@ai-sdk/provider` 4.
- Consumir o stream devolvido até o fim e esperar o `record` com `vi.waitFor`.

Casos:

1. **Normal:** o modelo emite "Olá" com 10 tokens de entrada e 5 de saída.
   - O stream tem o texto "Olá".
   - `messages.create` é chamado com a mensagem do usuário.
   - `record` recebe `status: "ok"`, `usage` `{ inputTokens: 10, outputTokens: 5, totalTokens: 15 }` e `reply.status: "completa"`.
   - `reply.id` é o `messageId` do chunk `start`.
2. **Falha antes do texto:** o `doStream` lança `APICallError` 429.
   - O stream tem um chunk `error` com `errorText === LLM_ERROR_MESSAGES.rate_limit`.
   - `record` recebe `status: "erro"`, `errorCode: "rate_limit"` e `reply: null`.
   - A mensagem do usuário foi criada.
3. **Texto parcial e depois erro:** `reply.status: "erro"`, e `reply.parts` tem o trecho.
4. **Aborto:** o `AbortController` é abortado depois do primeiro chunk de texto. `record` recebe `status: "interrompida"` e `reply.status: "interrompida"`, com o trecho.
5. **Tentar de novo:** a mensagem do usuário já existe nesta conversa com o mesmo texto, e `trigger: "regenerate-message"`.
   - `messages.create` não é chamado.
   - `deleteAssistantAfter` é chamado com o `createdAt` dela.
6. **Id de outra conversa:** `ConflictException`. Nada gravado, modelo não chamado.
7. **Janela de histórico:** `listLatest` recebe `{ limit: 20, excludeStatuses: ["erro"] }`.
8. **Modelo fora do catálogo:** `UnprocessableEntityException`. `messages.create` não é chamado.

- [ ] **Passo 7.2:** rodar os testes da API. Esperado: FAIL.
- [ ] **Passo 7.3:** implementar repository, `decideOutcome`, service e controller. Registrar no `ConversationsModule`.
- [ ] **Passo 7.4:** rodar os testes da API. Esperado: PASS, sem avisos de API obsoleta no output.
- [ ] **Passo 7.5:** com a API no ar e uma chave real, mandar uma mensagem pelo `curl`:
  ```
  curl -N -X POST localhost:3000/api/conversations/<id>/chat \
    -H 'content-type: application/json' \
    -d '{"trigger":"submit-message","message":{"id":"m1","role":"user","parts":[{"type":"text","text":"Diga oi"}]}}'
  ```
  Esperado:
  - eventos SSE com `text-delta`, terminando em `finish`;
  - no banco, duas linhas em `messages` e uma em `llm_calls` com tokens.
- [ ] **Passo 7.6:** commit `feat(api): chat com streaming e registro de chamadas à LLM`.

---

### Tarefa 8: front, base e agentes no Menu Principal

**Arquivos:**
- Modificar:
  - `apps/app/package.json`: `ai: catalog:`, `@ai-sdk/react`, `react-hook-form`, `@hookform/resolvers`, `streamdown`, `@central-agentes/contracts: workspace:*`;
  - `apps/app/vite.config.ts`: `server.proxy = { "/api": "http://localhost:3000" }`;
  - `apps/app/src/features/menu-agents/menu-agents-page.tsx`.
- Criar:
  - `apps/app/src/lib/api-client.ts`;
  - `apps/app/src/features/agents/agents-api.ts`;
  - `apps/app/src/features/agents/components/agent-form-sheet.tsx` e `agent-card.tsx`.
- shadcn: `pnpm dlx shadcn@latest add textarea select label card badge dialog`, rodado em `apps/app`.

**Interfaces (produz):**
- `api-client.ts`:
  - `class ApiError extends Error { status: number }`. A `message` vem do corpo do Nest; se for array, as linhas são juntadas com `\n`;
  - `apiGet<T>(path: string, schema: z.ZodType<T>): Promise<T>`;
  - `apiSend<T>(method: "POST" | "PATCH", path: string, body: unknown, schema: z.ZodType<T>): Promise<T>`;
  - os caminhos são relativos a `/api`.
- `agents-api.ts`:
  - `useModels()` com a chave `["models"]`;
  - `useAgents()` com a chave `["agents"]`;
  - `useCreateAgent()` e `useUpdateAgent()`, que invalidam `["agents"]`.
- `AgentFormSheet` (props `{ open: boolean; onOpenChange: (open: boolean) => void; agent?: Agent }`):
  - React Hook Form + `zodResolver(createAgentSchema)`;
  - select de modelos com os indisponíveis desabilitados;
  - se o modelo atual do agente estiver indisponível, ele aparece selecionado com o sufixo " (indisponível)";
  - erro da API aparece no formulário.
- `AgentCard` (props `{ agent: Agent; modelLabel: string; onEdit: () => void }`).

- [ ] **Passo 8.1:** instalar as dependências e os componentes, e configurar o proxy.
- [ ] **Passo 8.2:** implementar `api-client`, `agents-api`, os dois componentes e o Menu Principal:
  - grade de `AgentCard`;
  - botão "Novo agente";
  - vazio: "Nenhum agente ainda. Crie o primeiro."
- [ ] **Passo 8.3:** rodar `pnpm --filter @central-agentes/app typecheck` e `pnpm --filter @central-agentes/app build`. Esperado: sem erros.
- [ ] **Passo 8.4:** com `pnpm dev`, verificar no navegador em `http://localhost:5174`:
  - "Novo agente" abre o painel;
  - salvar com nome vazio mostra erro sem chamar a API;
  - modelos sem chave aparecem desabilitados;
  - criar e editar um agente atualiza a grade.
  - Trocar no banco o `model_id` do agente por um id fora do catálogo: o formulário mostra o modelo "(indisponível)".
- [ ] **Passo 8.5:** commit `feat(app): cadastro de agentes no Menu Principal`.

---

### Tarefa 9: front, chat

**Arquivos:**
- Criar em `apps/app/src/features/chat/`:
  - `chat-api.ts`;
  - `components/conversation-view.tsx`, `message-list.tsx`, `message-item.tsx`, `chat-composer.tsx`, `new-chat-dialog.tsx`, `test-environment-banner.tsx`.
- Modificar:
  - `apps/app/src/router.tsx`: rota `chat/:conversationId` com `ChatPage`;
  - `features/chat/chat-page.tsx`, `features/chat/types.ts`;
  - `features/chat/components/chat-sidebar.tsx` e `chat-sidebar-header.tsx`;
  - `features/agents/components/agent-card.tsx`: botão "Conversar";
  - `apps/app/src/index.css`: diretiva `@source` exigida pelo Streamdown (ver o README dele).

**Interfaces:**
- Consome: `apiGet`/`apiSend`, `useAgents`, `useModels`, os contratos de conversa e chat.
- Produz:
  - `chat-api.ts`:
    - `useConversations()` com a chave `["conversations"]`;
    - `useCreateConversation()`, que invalida `["conversations"]`;
    - `useConversationMessages(id: string)` com a chave `["conversations", id, "messages"]`.
  - `types.ts`:
    - `type ChatUIMessage = UIMessage<MessageMetadata>`;
    - `toChatAgentItem(summary: ConversationSummary): ChatAgentItem`, com `name = agentName`, `lastMessage = title ?? lastMessagePreview ?? ""` e `unreadCount = 0`.
  - `ChatSidebarHeader`:
    - nova prop opcional `onNewChat`, com o item "Novo chat" no menu "+";
    - itens sem callback não aparecem. "Novo projeto" some nesta etapa.
  - `ConversationView` (props `{ conversationId: string; initialMessages: ChatUIMessage[]; agentName: string; modelLabel: string }`):
    - `useChat<ChatUIMessage>({ id, messages: initialMessages, transport })`;
    - o `transport` é `new DefaultChatTransport({ api: \`/api/conversations/${conversationId}/chat\`, prepareSendMessagesRequest: ({ messages, trigger }) => ({ body: { message: messages.at(-1), trigger } }) })`;
    - no fim de cada resposta, invalida `["conversations"]`;
    - a `ChatPage` só monta o componente depois de carregar o histórico, com `key={conversationId}`.
  - `ChatComposer`:
    - Enter envia, Shift+Enter quebra linha;
    - "Enviar" fica desabilitado com texto vazio ou só espaços, acima de `MAX_MESSAGE_LENGTH`, ou com status `submitted`/`streaming`;
    - durante a resposta, aparece "Parar", que chama `stop()`.
  - `MessageItem`:
    - usuário à direita;
    - assistente à esquerda, com Markdown pelo `Streamdown`;
    - marca discreta "interrompida" ou "falhou" conforme `metadata.status`.
  - Erro do `useChat`: aparece dentro da conversa, com a mensagem do servidor e o botão "Tentar de novo", que chama `regenerate()`.
  - `TestEnvironmentBanner`, com o texto exato: "Ambiente de testes: não use dados reais da empresa."

- [ ] **Passo 9.1:** implementar `chat-api`, `types`, a rota e a `ChatPage`:
  - barra lateral com as conversas reais;
  - item selecionado vindo do parâmetro da rota;
  - "Novo chat" abre o `NewChatDialog`: escolher o agente, `POST /conversations` e navegar para `/chat/:id`;
  - "Novo agente" abre o `AgentFormSheet`.
- [ ] **Passo 9.2:** implementar `ConversationView`, `MessageList`, `MessageItem`, `ChatComposer`, o banner e o botão "Conversar" no `AgentCard`, que faz o mesmo fluxo do "Novo chat" com o agente já escolhido.
- [ ] **Passo 9.3:** rodar typecheck e build do app. Esperado: sem erros.
- [ ] **Passo 9.4:** verificar no navegador, com a API e uma chave real:
  - mandar mensagem e ver a resposta chegar aos poucos, em Markdown;
  - recarregar: a conversa continua lá, e a barra lateral mostra o título;
  - "Parar" no meio: o trecho fica e, depois de recarregar, aparece com "interrompida";
  - Shift+Enter quebra linha; "Enviar" desabilitado com só espaços;
  - forçar um erro (chave inválida no `.env`, reiniciar a API): aparece "A chave do provedor foi recusada. Confira o .env da API." e "Tentar de novo";
  - corrigir a chave e clicar em "Tentar de novo": a resposta aparece, e a pergunta não duplica;
  - console do navegador sem erros.
- [ ] **Passo 9.5:** commit `feat(app): chat com agentes`.

---

### Tarefa 10: verificação final

- [ ] **Passo 10.1:** rodar `pnpm build`, `pnpm typecheck`, `pnpm test` e `pnpm lint` na raiz. Esperado: todos passam.
- [ ] **Passo 10.2:** percorrer os critérios de pronto da spec §7, um a um, no navegador. Inclui trocar o modelo de um agente para outro provedor e conversar de novo.
- [ ] **Passo 10.3:** testar uma vez por provedor configurado (OpenRouter, Groq, Google): criar agente, conversar e confirmar a linha em `llm_calls` com provedor, modelo, tokens e duração.
- [ ] **Passo 10.4:** confirmar que nenhuma chave vazou:
  - `grep -rE "sk-or-|gsk_|AIza" apps/app/dist` não acha nada;
  - a aba de rede do navegador não mostra chave;
  - o log da API, depois de um erro 401, não mostra a chave.
- [ ] **Passo 10.5:** log da API sem avisos de API obsoleta do AI SDK durante uma conversa.
- [ ] **Passo 10.6:** se algum passo mudou algo, commit `chore: ajustes da verificação final`.
