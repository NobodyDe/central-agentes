# Design: etapa 1, agente ligado a uma LLM com chat de texto

Data: 2026-12-09. Status: aprovado pelo Henrique em 2026-12-09.

Base: [docs/pesquisa/](../pesquisa/README.md), [stack.md](../pesquisa/stack.md), [design do monorepo](2026-12-08-monorepo-setup-design.md) e a conversa com o Henrique em 2026-12-09.

Marcação: o que o Henrique decidiu está escrito como decisão. O que é escolha minha leva *(proposta)* e pode ser corrigido.

## 1. Intenção

A Central é o hub de agentes da Sondotecnica. Os agentes se diferenciam dos bots de mercado (Grok Bot, Muse, OpenBot) por conhecerem a empresa e o setor, terem acesso às ferramentas internas e lembrarem como cada pessoa trabalha. Vale tanto para os agentes prontos, feitos por diretoria, quanto para os agentes que cada pessoa cria. O projeto precisa provar valor com métricas e ROI.

Esta etapa é o alicerce: **um agente ligado a uma LLM, com chat de texto**. Em cima dele entram depois, uma de cada vez: instruções, skills, memória, contexto e chamada de ferramentas (seção 9).

A pessoa escolhe a IA que quiser. A Central oferece opções grátis, e quem tiver Claude, Gemini ou ChatGPT poderá usar a própria conta (seção 3 explica os limites disso).

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**

- Criar e editar um agente com nome, descrição e modelo.
- Conversar com o agente pelo chat, com a resposta aparecendo enquanto é gerada.
- Conversas e mensagens salvas no Postgres: recarregar a página não perde nada.
- Trocar o modelo de um agente é só configuração, sem mudar código.
- Toda chamada à LLM registrada com tokens, duração e resultado, desde a primeira mensagem. *(proposta: métrica é o objetivo do projeto. Os dados desta etapa são descartáveis, mas o registro já nasce pronto para quando houver dados reais.)*

**Não-objetivos (ficam para etapas seguintes)**

- Instruções, skills, memória, conhecimento (RAG) e ferramentas do agente.
- Login (Microsoft Entra). Na etapa 1 existe um usuário de teste fixo. *(proposta)*
- Chave própria do usuário (Claude, Gemini, OpenAI) e "Sign in with ChatGPT".
- Projetos, não lidos e badges da barra lateral do chat (a interface já tem; ficam vazios).
- Anexos, imagens e voz: só texto.
- Retomar resposta depois de recarregar a página no meio da geração (*resumable streams*).
- Custo em dinheiro: os modelos são grátis. Só tokens.
- Deploy e instância compartilhada. **Decisão do Henrique: cada pessoa do time roda a Central na própria máquina.** Os dados da etapa 1 são descartáveis.

**Anti-objetivos (fracasso mesmo funcionando)**

- Dados reais da empresa entrarem nos modelos grátis. **Decisão do Henrique: a etapa 1 é só para testes do time.** Os provedores grátis usam as conversas para treino ou guardam registros.
- Chave de API chegar ao navegador, a log ou a resposta da API.
- O formato de um provedor específico vazar para o banco ou para o front: trocar de provedor tem de ser configuração.
- Construir agora algo "para o futuro" que nenhuma tela usa (tabelas de memória, ferramentas, etc.).

## 3. Restrições

**Assinaturas não servem como chave** (verificado em 2026-12-09; fontes na seção 10):

| Conta | Pode ser usada por um app nosso? | Caminho |
|---|---|---|
| Claude Pro/Max | **Não.** A Anthropic proibiu nos termos (fev/2026) e bloqueia no servidor. | Chave de API própria (paga por uso). Etapa futura. |
| Google AI Pro (Gemini) | **Não.** Os termos do Gemini CLI tratam como violação e o Google suspende contas. | Chave de API do AI Studio/Vertex. Etapa futura. |
| ChatGPT Plus/Pro | **Sim, com aprovação.** "Sign in with ChatGPT" (set/2026) existe, mas app hospedado de empresa entra por lista de espera. | Pedir acesso à OpenAI. Etapa futura. |

**Provedores grátis** (para testes):

- O plano grátis do Gemini usa as conversas para treinar modelos, com revisão humana.
- Modelos `:free` do OpenRouter: 20 pedidos/minuto e 50/dia por conta (1.000/dia depois de uma compra única de US$ 10). Os modelos grátis entram e saem da lista sem aviso.
- Groq: limites diários por modelo (na casa de 1.000 pedidos/dia).
- Kimi K2.6 e MiniMax têm versão grátis no OpenRouter. DeepSeek, Kimi e MiniMax não têm API grátis própria, mas são baratos (DeepSeek V4 Flash: ~US$ 0,14 por milhão de tokens de entrada).
- **Consequência:** como cada pessoa roda na própria máquina, cada uma cria as próprias chaves grátis. Assim os limites diários não são divididos, e ninguém precisa repassar chave. *(proposta)*

**Versões verificadas no npm em 2026-12-09** (versões maduras: a proteção de idade mínima do pnpm 11 recusou as mais novas):

| Pacote | Versão | Onde |
|---|---|---|
| `ai` | 7.1.1 | api e app |
| `@ai-sdk/react` | 4.0.196 (aceita React `^19.2.1`; o app usa 19.3) | app |
| `@openrouter/ai-sdk-provider` | 3.1.0 (exige `ai ^7`) | api |
| `@ai-sdk/groq` | 4.0.91 | api |
| `@ai-sdk/google` | 4.0.133 | api |

- Todos exigem Node 22+ e são ESM. O monorepo já usa Node 24 e é ESM.
- O `ai` aceita `zod ^4.1.8`. O catálogo do monorepo tem `^4.6.7`.
- O `ai` entra no `catalog` do `pnpm-workspace.yaml`, como o `zod`: front e API precisam da mesma versão, porque o formato de mensagem é o mesmo dos dois lados. *(proposta)*

## 4. Abordagens consideradas

| Abordagem | Como funciona | Troca |
|---|---|---|
| **A. Vercel AI SDK 7 (escolhida)** | Uma biblioteca para todos os provedores. `streamText` na API, `useChat` no React. Já traz chamada de ferramentas, MCP, saída estruturada e contagem de tokens. | O formato de mensagem dela (`UIMessage`) passa a ser parte dos contratos e do banco. A biblioteca muda rápido: funções ficam obsoletas a cada versão grande. |
| B. Camada própria sobre o formato da OpenAI | SDK `openai` com `baseURL` diferente por provedor. Streaming e hook do front escritos por nós. | Controle total e menos dependência. Mas escrevemos à mão o loop de ferramentas, o cliente MCP e as diferenças entre provedores. Gemini e Anthropic perdem recursos no formato da OpenAI (cache, raciocínio). |
| C. Gateway na frente (LiteLLM ou só OpenRouter) | A Central fala com um endereço só; o gateway cuida de provedores e chaves. | Mais um serviço para operar (LiteLLM é Python e teve versões comprometidas no PyPI em 2026), ou um SaaS que cobra taxa e por onde passam todos os dados. Dificulta a chave própria por pessoa. |

Descartados: frameworks de agente completos (Mastra, LangChain, a biblioteca de agentes do LibreChat). Eles trazem memória, contexto e armazenamento prontos, do jeito deles. É exatamente isso que a Central quer construir peça por peça, e é o diferencial dela.

**Escolha do Henrique: A.** A etapa 1 sai rápida, e instruções, skills, memória, contexto e ferramentas usam a mesma biblioteca, sem trocar de base no meio.

O LibreChat (MIT) continua como referência de código para partes específicas (lista de acesso, MCP, aprovação de ferramentas), não como motor.

## 5. AI SDK 7.1: o que usar e o que evitar

Documentação consultada pelo Context7 (`/vercel/ai`, versão `ai_7.0.0`) e conferida nos tipos publicados do `ai@7.1.3`. Na 7.1, vários nomes dos exemplos da internet estão obsoletos. Usar sempre a coluna da direita:

| Obsoleto (gera aviso) | Usar na 7.1 |
|---|---|
| `system` | `instructions` |
| `onFinish` (em `streamText` e em `toUIMessageStream`) | `onEnd` |
| `onStepFinish` | `onStepEnd` |
| `result.toUIMessageStream()`, `result.pipeUIMessageStreamToResponse()` | Funções avulsas: `toUIMessageStream({ stream: result.stream })` e `pipeUIMessageStreamToResponse({ response, stream })` |
| `totalUsage` | `usage` |
| `maxSteps` | `stopWhen: isStepCount(n)` (etapa de ferramentas) |
| `parameters` na ferramenta | `inputSchema` (etapa de ferramentas) |

Outras coisas verificadas:

- `convertToModelMessages` é assíncrona (devolve `Promise`).
- `createProviderRegistry` separa provedor e modelo no **primeiro** `:`. Por isso `openrouter:moonshotai/kimi-k2.6:free` funciona.
- Testes: `MockLanguageModelV4` e `simulateReadableStream` vêm de `ai/test`.
- Há um exemplo oficial com Nest (`@Res()` do Express + `pipeUIMessageStreamToResponse`), no cookbook "API servers / Nest".
- O provider do OpenRouter aceita `usage: { include: true }`, que devolve tokens detalhados e custo em `providerMetadata.openrouter.usage`.

## 6. Arquitetura

### 6.1 Fluxo de uma mensagem

```
App (useChat)                         API (Nest)                                  Provedor
  | POST /api/conversations/:id/chat    |                                           |
  | { message } (só a última)           |                                           |
  |------------------------------------>| valida corpo (Zod dos contratos)          |
  |                                     | carrega conversa, agente e histórico      |
  |                                     | grava a mensagem do usuário               |
  |                                     | resolve o modelo pelo registro            |
  |                                     | streamText(...) ------------------------->|
  |<========= SSE (UI message stream) ==|<========= tokens =========================|
  |                                     | onEnd: grava resposta + chamada de LLM    |
```

### 6.2 Provedores e catálogo de modelos

- Um módulo `llm` na API com:
  - o **registro de provedores** (`createProviderRegistry`) com `openrouter`, `groq` e `google`;
  - o **catálogo de modelos**: uma lista fixa no código. Cada item tem `id` (`provedor:modelo`), `label`, `provider` e `free: true`. *(proposta: tabela no banco só quando alguém além do time precisar editar a lista)*
- Chaves só no `.env` da API: `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`. O `.env.example` traz os nomes, sem valores, e o link de onde criar cada chave.
- Provedor sem chave fica desligado: os modelos dele aparecem como indisponíveis e não podem ser escolhidos. A API sobe mesmo sem nenhuma chave. *(proposta)*
- Modelos iniciais sugeridos, a confirmar na hora de construir porque a lista grátis muda: Kimi K2.6 e MiniMax (`:free` no OpenRouter), um `gpt-oss` ou Qwen no Groq e um Gemini Flash no Google.
- Ninguém fora do módulo `llm` importa pacote de provedor. O resto da API só conhece o `id` do modelo.

### 6.3 Banco de dados (Prisma)

Modelos em inglês, PascalCase no Prisma, tabelas em snake_case via `@@map`. *(proposta, segue a pesquisa)*

IDs gerados pela API, com uma exceção: o id da mensagem do usuário é criado pelo `useChat` no navegador. A API aceita esse id depois de validar o formato e confirmar que ele não existe em outra conversa. *(minha decisão)*

| Tabela | Campos principais | Para quê |
|---|---|---|
| `users` | `id`, `name`, `email` (único), `created_at` | Dono das conversas e dos agentes. Na etapa 1 tem um único usuário, criado por *seed*. |
| `agents` | `id`, `name`, `description?`, `model_id`, `owner_id`, `created_at`, `updated_at` | O agente. `model_id` no formato `provedor:modelo`. |
| `conversations` | `id`, `agent_id`, `user_id`, `title?`, `created_at`, `updated_at` | Uma conversa com um agente. `updated_at` muda a cada mensagem e ordena a barra lateral. |
| `messages` | `id`, `conversation_id`, `role`, `parts` (JSONB), `metadata` (JSONB?), `status`, `created_at` | Uma mensagem. `id` é o mesmo da `UIMessage`. `parts` guarda o formato do AI SDK, para ferramentas e raciocínio entrarem depois sem migração. `status`: `completa`, `interrompida` ou `erro`. |
| `llm_calls` | `id`, `conversation_id`, `message_id?`, `user_id`, `agent_id`, `provider`, `model`, `status` (`ok`, `interrompida`, `erro`), `error_code?`, `input_tokens?`, `output_tokens?`, `total_tokens?`, `reasoning_tokens?`, `cached_input_tokens?`, `finish_reason?`, `duration_ms`, `created_at` | Uma linha por chamada à LLM, inclusive as que falham. É a base das métricas: uso por pessoa, agente e modelo, e taxa de erro por modelo. *(proposta)* |

- `user_id` e `agent_id` repetidos em `llm_calls` evitam joins nos relatórios. *(proposta)*
- `provider` e `model` ficam gravados na chamada: se o agente trocar de modelo, o histórico continua certo.
- Nada de colunas para instruções, memória ou ferramentas agora. Entram nas etapas delas.

**Respostas que não terminam bem** *(minha decisão)*:

- **Falha antes de qualquer texto:** nenhuma resposta é gravada. Fica só a linha em `llm_calls`, com `status: erro` e `message_id` vazio.
- **Falha depois de algum texto:** o trecho é gravado com `status: erro`.
- **Interrompida pelo usuário:** o trecho é gravado com `status: interrompida`.
- **Depois de recarregar:** as três aparecem na conversa, com uma marca discreta ("interrompida", "falhou").
- **Histórico enviado ao modelo:** leva as respostas `completa` e `interrompida`, mas não as de `erro`.
- `llm_calls.message_id` usa `ON DELETE SET NULL`. Assim, "tentar de novo" pode apagar a resposta antiga sem perder a métrica da chamada.

### 6.4 Contratos (`packages/contracts`)

Um arquivo por domínio, como hoje (`health.ts`):

- `models.ts`: `modelOptionSchema` (`id`, `label`, `provider`, `free`, `available`).
- `agents.ts`: `agentSchema`, `createAgentSchema`, `updateAgentSchema` (nome 1–80 caracteres, descrição até 500, `modelId` obrigatório).
- `conversations.ts`: `conversationSummarySchema` (para a barra lateral: id, agente, título, última mensagem, `updatedAt`) e `createConversationSchema` (`agentId`).
- `chat.ts`:
  - `chatRequestSchema`: `{ message, trigger }`:
    - `message`: mensagem do usuário **só de texto** (`role: 'user'`, `parts` só com `type: 'text'`, texto de 1 a 20.000 caracteres);
    - `trigger`: `'submit-message'` (mensagem nova) ou `'regenerate-message'` ("tentar de novo"). São os mesmos valores que o `useChat` entrega ao `prepareSendMessagesRequest`;
  - `messageMetadataSchema`: o que vai junto com a resposta (`model`, `usage` com os tokens).

O pacote **não** depende do `ai`. O front monta o tipo da mensagem com `UIMessage<MessageMetadata>`, juntando o tipo do `ai` com o do contrato. A API valida o histórico com `validateUIMessages` do próprio AI SDK, passando `messageMetadataSchema`. *(proposta: os contratos continuam só com Zod)*

### 6.5 API

**Organização.** Decisão do Henrique: a API é dividida em módulos do Nest. Dentro de cada módulo, o service tem a lógica e o repository faz só as consultas ao banco.

| Camada | Faz | Não faz |
|---|---|---|
| Controller | Rota HTTP, validação com os schemas dos contratos, status da resposta. No chat, entrega o streaming na resposta do Express (`@Res()`). | Regra de negócio. Importar `PrismaService` ou repository. |
| Service | Regras e orquestração: valida modelo, monta histórico, chama a LLM, decide o que gravar. Fala com outros módulos pelos services que eles exportam. | Importar `PrismaService`. Usar o repository de outro módulo. |
| Repository | Consultas Prisma puras. Devolve dados simples. É a única camada que importa `PrismaService`. Gravações que precisam ser atômicas em mais de uma tabela ficam num único método, com `$transaction`. | Regra de negócio, chamar LLM, lançar erro HTTP. |

Módulos da etapa 1 *(proposta para a divisão; as regras acima são do Henrique)*:

| Módulo | Controller | Service | Repository |
|---|---|---|---|
| `llm` | `ModelsController` (`GET /models`) | `LlmService`: catálogo, registro de provedores, resolver modelo, traduzir erro do provedor | nenhum (o catálogo fica no código) |
| `users` | nenhum | `CurrentUserService`: o único ponto que diz quem é o usuário atual | `UsersRepository` |
| `agents` | `AgentsController` | `AgentsService` (usa `LlmService` para validar o modelo) | `AgentsRepository` |
| `conversations` | `ConversationsController` (conversas e histórico) e `ChatController` (streaming) | `ConversationsService` e `ChatService` (fluxo do chat abaixo) | `ConversationsRepository`, `MessagesRepository`, `LlmCallsRepository` |
| `health` | `HealthController` (já existe) | `HealthService` | `HealthRepository` (`SELECT 1`) |

- O chat fica dentro de `conversations`. Assim, gravar a resposta e a linha de `llm_calls` na mesma transação é um método só de repository, sem cruzar módulos. *(proposta)*
- O `health` atual chama o Prisma direto do controller. Ele passa a seguir a regra: a consulta vai para `HealthRepository` e o teste existente passa a cobrir o `HealthService`. *(proposta)*

**Endpoints** (todos sob `/api`):

| Método e rota | Faz |
|---|---|
| `GET /models` | Lista o catálogo, com `available` conforme as chaves configuradas. |
| `GET /agents` | Lista os agentes. |
| `POST /agents` | Cria. Rejeita `modelId` fora do catálogo ou indisponível. |
| `GET /agents/:id` | Detalhe. |
| `PATCH /agents/:id` | Edita nome, descrição ou modelo. |
| `GET /conversations` | Lista as conversas do usuário, mais recentes primeiro. |
| `POST /conversations` | Cria uma conversa vazia com um agente. Devolve o `id`. |
| `GET /conversations/:id/messages` | Histórico da conversa, no formato `UIMessage`. |
| `POST /conversations/:id/chat` | Recebe a nova mensagem do usuário e devolve a resposta em streaming (SSE). |

- Sem login, toda requisição age como o usuário de teste. Isso fica num único ponto, o `CurrentUserService`, para o login entrar depois trocando só esse ponto. *(proposta)*
- Primeira rota com corpo: registrar agora o `StandardSchemaValidationPipe` global, como previsto no design do monorepo.

**Chat (`POST /conversations/:id/chat`), em ordem:**

1. Valida o corpo com `chatRequestSchema`.
2. Carrega conversa (404 se não existir ou não for do usuário), agente e histórico.
3. Grava a mensagem do usuário **antes** de chamar o modelo. Se o modelo falhar, a pergunta não se perde. A gravação é idempotente: se o id já existe nesta conversa com o mesmo texto, não grava de novo. *(minha decisão)*
4. Se `trigger` for `'regenerate-message'`, apaga as respostas depois da última mensagem do usuário antes de chamar o modelo. *(minha decisão)*
5. Se a conversa não tiver título, usa o começo da primeira mensagem. *(proposta; título gerado por LLM fica para depois)*
6. Resolve o modelo pelo registro. Provedor sem chave: erro 422 antes de abrir o streaming.
7. Monta o histórico: só as **últimas 20 mensagens** (constante no código), seguindo as regras de status da seção 6.3. *(minha decisão)*
   - Por quê: os planos grátis têm contexto e tokens por minuto pequenos, e conversas longas de teste começariam a falhar.
   - É uma regra provisória: a etapa "Contexto" substitui por uma estratégia de verdade.
8. Chama `streamText` com `messages: await convertToModelMessages(...)` e `abortSignal`. Sem `instructions` nesta etapa.
9. Responde com `pipeUIMessageStreamToResponse` + `toUIMessageStream`, passando:
   - `originalMessages` e `generateMessageId`: o id da resposta é gerado na API e é o mesmo no banco e no front;
   - `messageMetadata`: modelo e tokens no fim;
   - `onError`: converte o erro em mensagem em português (abaixo);
   - `onEnd`: grava a resposta e a linha de `llm_calls` **na mesma transação**, e atualiza `conversations.updated_at`.

**Parar e desconectar:**

- O botão "parar" do front chama `stop()` do `useChat`, que fecha a conexão.
- A API liga um `AbortController` ao fechamento da resposta (quando ela ainda não terminou) e passa o `signal` para o `streamText`. A geração para no provedor.
- O que já tinha sido gerado é gravado com `status: interrompida`, e a chamada em `llm_calls` com `status: interrompida`.
- Sem *resumable streams* nesta etapa: fechar a aba no meio também interrompe.

**Erros mostrados ao usuário** (o resto vai para o log com detalhes e aparece como erro genérico):

| Caso | Mensagem |
|---|---|
| Limite do plano grátis (429) | "Este modelo grátis atingiu o limite agora. Tente outro modelo ou mais tarde." |
| Modelo removido ou inexistente no provedor | "Este modelo não está mais disponível. Troque o modelo do agente." |
| Provedor fora do ar ou tempo esgotado | "O provedor não respondeu. Tente de novo." |
| Conversa maior que o contexto do modelo | "Esta conversa ficou longa demais para este modelo. Comece um chat novo ou troque o modelo." |

Em todos os casos, a chamada entra em `llm_calls` com `status: erro` e `error_code`.

**Segurança:**

- Chaves só no processo da API. Nunca em resposta, log ou mensagem de erro.
- Corpo limitado (texto de até 20.000 caracteres).

### 6.6 App (front)

- **Proxy do Vite:** `/api` → `http://localhost:3000`. Entra agora, junto com a primeira chamada à API, como previsto no design do monorepo. Sem CORS.
- **Bibliotecas novas:** `ai` (catálogo), `@ai-sdk/react`, `react-hook-form` e o resolver de Zod. Mais uma biblioteca de Markdown que aguente texto chegando aos poucos (escolha do construtor).
- **Menu Principal (`/`):** grade com os agentes e o botão "Novo agente". O formulário (nome, descrição, modelo) abre num painel lateral (`Sheet`) e serve para criar e editar. A lista de modelos vem de `GET /api/models`, com os indisponíveis desabilitados.
- **Chat dos Agentes (`/chat` e `/chat/:conversationId`):**
  - A barra lateral que já existe (`features/chat/components/`) passa a listar as conversas reais (`GET /api/conversations`). Projetos, não lidos e badges ficam vazios.
  - "Novo chat": escolher um agente → `POST /api/conversations` → abre `/chat/:id`.
  - Área da conversa:
    - cabeçalho com nome do agente e modelo;
    - mensagens, com a resposta em Markdown;
    - campo de texto (Enter envia, Shift+Enter quebra linha);
    - botão "parar" durante a resposta;
    - erro dentro da conversa, com "tentar de novo" (chama `regenerate()` do `useChat`).
  - Aviso fixo e discreto: "Ambiente de testes: não use dados reais da empresa." *(proposta, por causa da decisão sobre dados)*
  - O `useChat` recebe `id` da conversa e `messages` iniciais de `GET /conversations/:id/messages`. O `DefaultChatTransport` usa `api: /api/conversations/:id/chat` e `prepareSendMessagesRequest` para mandar **só a última mensagem do usuário** e o `trigger`.
  - No fim de cada resposta, o TanStack Query invalida a lista de conversas, para atualizar título e ordem.
- O front tem trabalho ainda não commitado (barra lateral, páginas, layout). Esta etapa parte dele.

### 6.7 Testes

- Na API, com Vitest. Os services são testados com repositories falsos (sem banco), e o chat com `MockLanguageModelV4` + `simulateReadableStream` (de `ai/test`). Nenhum teste automático chama provedor real: chaves grátis e limites diários.
- Casos mínimos do chat:
  1. Mensagem normal: grava a pergunta, devolve a resposta em streaming, grava a resposta e uma `llm_calls` com tokens.
  2. Provedor falha: a pergunta continua gravada, o cliente recebe a mensagem de erro em português, `llm_calls` com `status: erro`.
  3. Cliente desconecta no meio: resposta parcial gravada como `interrompida`.
  4. "Tentar de novo": a pergunta não é duplicada, a resposta antiga sai e a nova entra.
  5. Conversa com mais de 20 mensagens: o modelo recebe só as últimas 20, sem as respostas com `erro`.
- Agentes: `modelId` fora do catálogo ou de provedor sem chave é rejeitado.
- Teste manual, uma vez por provedor, com chave real: criar agente, conversar, trocar o modelo, conversar de novo.

## 7. Critérios de pronto

1. Criar um agente escolhendo um modelo grátis; editar e trocar o modelo.
2. Abrir um chat com o agente, mandar mensagem e ver a resposta aparecer aos poucos.
3. Recarregar a página: conversa e mensagens continuam lá. A barra lateral lista as conversas, a mais recente primeiro.
4. "Parar" corta a resposta. O trecho já gerado continua visível depois de recarregar.
5. Erro do provedor (ex.: limite grátis) aparece como mensagem legível, e a pergunta não some.
6. Cada resposta tem uma linha em `llm_calls` com provedor, modelo, tokens, duração e status.
7. Trocar o modelo do agente para outro provedor muda a próxima resposta sem mudar código.
8. Nenhuma chave de API aparece no navegador (rede, código do bundle) nem nos logs.
9. Nenhum uso de API obsoleta do AI SDK 7.1 (sem avisos de obsoleto no console da API).
10. Só arquivos `*.repository.ts` importam `PrismaService`. Nenhum controller importa repository.
11. `pnpm build`, `pnpm typecheck`, `pnpm test` e `pnpm lint` passam.

## 8. Deixado para quem constrói

- IDs exatos dos modelos grátis, confirmados no dia.
- Formato dos IDs (UUID v7, cuid etc.) e a ordem das mensagens (`created_at` ou sequência).
- Biblioteca de Markdown e detalhes visuais das telas, no padrão shadcn já usado.
- Como juntar o `usage` do `streamText` com o `onEnd` do `toUIMessageStream`. A única exigência é que resposta e `llm_calls` sejam gravadas juntas.
- Se os repositories ganham testes contra um banco real de teste nesta etapa ou depois.
- Tamanho do título automático.
- Nomes de arquivos dentro de cada módulo da API e de `apps/app/src/features`.

## 9. Etapas seguintes (ordem combinada)

Cada uma vira seu próprio design. O AI SDK já tem o ponto de encaixe de cada uma:

1. **Instruções**: campo Markdown no agente → `instructions` do `streamText`.
2. **Skills**: receitas `SKILL.md` carregadas sob demanda.
3. **Memória**: fatos por pessoa, que exigem login.
4. **Contexto**: conhecimento da empresa e do setor (RAG com pgvector).
5. **Ferramentas**: `tools` + `stopWhen`, MCP, aprovação humana em ações sensíveis.

Também na fila, sem ordem definida:

- login Microsoft Entra;
- chave própria do usuário (Claude, Gemini, OpenAI), guardada criptografada;
- pedido de acesso ao "Sign in with ChatGPT";
- escolha de um provedor pago que não treine com os dados, antes de entrar dado real.

## 10. Fontes

- AI SDK 7, via Context7 (`/vercel/ai`, `ai_7.0.0`) e tipos do `ai@7.1.3` no npm. Páginas: [chatbot](https://ai-sdk.dev/v7/docs/ai-sdk-ui/chatbot), [persistência de mensagens](https://github.com/vercel/ai/blob/ai@7.0.0/content/docs/04-ai-sdk-ui/03-chatbot-message-persistence.mdx), [Nest](https://github.com/vercel/ai/blob/ai@7.0.0/content/cookbook/15-api-servers/50-nest.mdx), [registro de provedores](https://github.com/vercel/ai/blob/ai@7.0.0/content/docs/03-ai-sdk-core/45-provider-management.mdx), [retomar e parar streams](https://github.com/vercel/ai/blob/ai@7.0.0/content/docs/04-ai-sdk-ui/03-chatbot-resume-streams.mdx).
- [Provider do OpenRouter para AI SDK](https://github.com/OpenRouterTeam/ai-sdk-provider).
- Assinaturas: [Anthropic proíbe OAuth de assinatura em apps de terceiros](https://winbuzzer.com/2026/02/19/anthropic-bans-claude-subscription-oauth-in-third-party-apps-xcxwbn/), [o que ainda funciona no Claude](https://news.creeta.com/en/claude-code-oauth-block-2026-third-party-tools/), [Gemini: suspensões](https://flaviocopes.com/google-ai-account-bans/), [fórum do Google](https://discuss.ai.google.dev/t/supported-gemini-subscription-access-for-a-third-party-vs-code-extension/189889), [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart), [plano do ChatGPT em outros apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites).
- Grátis e preços: [termos da Gemini API](https://ai.google.dev/gemini-api/terms), [comparativo do OpenRouter](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/), [Requesty: limites e treino](https://www.requesty.ai/blog/free-llm-apis), [preços DeepSeek](https://api-docs.deepseek.com/quick%5Fstart/pricing/), [Kimi K2.6 grátis](https://openrouter.ai/moonshotai/kimi-k2.6%3Afree), [preços MiniMax](https://platform.minimax.io/docs/guides/pricing-payg).
