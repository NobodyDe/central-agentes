# DougBot (DougBotAPP/DougBot)

Repositório: https://github.com/DougBotAPP/DougBot
Análise feita lendo o código (nada foi executado). Caminhos relativos à raiz do repositório.

> **Licença: AGPL-3.0** (baseado no agentes.chat, da Codari Global, empresa brasileira; existe licença comercial alternativa). Uso interno na empresa é permitido, inclusive modificando. Mas **qualquer código AGPL que entrar no nosso projeto obriga o projeto inteiro a ser AGPL** e a oferecer o código-fonte a quem usa pela rede. Recomendação: levar conceitos, não copiar código. Se um dia quisermos usar o DougBot como base de verdade, isso é uma decisão jurídica à parte.

## Resumo em uma frase

**Servidor web self-hosted** estilo "Slack com agentes": pessoas e agentes de IA trabalham juntos em canais, DMs e threads. O DougBot **tem o próprio loop de LLM** (chamada ao modelo → ferramentas → resposta), multi-empresa, com permissões, aprovações, orçamento, rotinas e auditoria. É, dos dois, **o mais parecido com o que a nossa Central quer ser.**

## 1. Tecnologias

| Camada | Tecnologia |
|---|---|
| Runtime | Bun 1.4 + TypeScript (não Node) |
| API | Hono + `@hono/zod-openapi` (Zod valida e gera OpenAPI) |
| Login | Better Auth (e-mail/senha, Google, GitHub, Apple). **Sem Microsoft/Entra ID** |
| Web | Vite + React 19, TanStack Router/Query, design system próprio sobre radix-ui (sem Tailwind/shadcn) |
| Banco | **Postgres 18 + pgvector**, Drizzle ORM. 279 migrações. Testes em PGlite (Postgres em memória) |
| Filas/jobs | **Sem Redis.** Uma tabela `outbox` no Postgres é fila e outbox transacional (`FOR UPDATE SKIP LOCKED`, lease, backoff, chave de deduplicação) |
| Tempo real | WebSocket nativo do Bun + Postgres `LISTEN/NOTIFY` |
| LLM | `@anthropic-ai/sdk` e `openai`. Anthropic, OpenAI, Gemini, OpenRouter, endpoints compatíveis |
| Embeddings | Voyage ou qualquer serviço compatível com OpenAI (ex.: Qwen3-Embedding local) |
| MCP | Como **cliente** (conecta a servidores MCP com OAuth) e como **servidor** (expõe a workspace para Claude/ChatGPT/Cursor em `/mcp`) |
| Deploy | `docker-compose.yml`: `postgres` + `dougbot` (uma imagem com web, API e workers) + opcionais (backup, voz, WhatsApp, meeting-bot, caddy) |

## 2. O que é um agente no DougBot

Uma linha na tabela `agents` (`packages/db/src/schema/agents.ts`, ~120 colunas). Agente não é usuário: a mensagem tem autor pessoa **ou** agente. Resumo dos campos:

```ts
agents = pgTable("agents", {
  id, orgId, name, handle /* @menção, único por empresa */,
  role, instructions, skipCommonInstructions,
  model, credentialId, backupModels,           // chave do provedor + modelos reserva
  ownerUserId, monthlyBudgetNanoUsd,           // dono e orçamento mensal
  audienceMode /* everyone | people | owner */, audienceUserIds, audienceRoleIds,  // quem conversa
  editorUserIds, editorRoleIds,                 // quem edita
  consultable,                                  // outros agentes podem consultá-lo?
  approvalsLevel /* always | risky | never */,  // quando pedir aprovação
  brain /* model | claude_code | codex ... */,
  appearance, photo, voice, groupId /* departamento */, reportsToAgentId,
  archivedAt, deletedAt, ...
```

Um agente é a soma de:

- **Prompt de sistema** montado em tempo de execução (`buildRunContext` em `packages/engine/src/context.ts`): identidade + contexto da empresa + instruções comuns + instruções do agente + regras de conduta + canal e membros + bloco de memória.
- **Modelo**: chave em `provider_credentials` (por empresa, criptografada).
- **Ferramentas**: linhas em `agent_scopes` (permissões tipo `context:read`).
- **Skills**: `agent_skills`.
- **Memória**: `context_items` ligados ao agente.
- **Canais**: o agente entra num canal como membro (`channel_members` com `autoReply`).
- **Templates**: arquivos Markdown com YAML (nome, handle, papel, time, skills) em `packages/engine/src/doug-team/agents/*.md`.

## 3. Como os agentes são salvos

- **Multi-empresa**: toda tabela tem `org_id`; um teste automatizado garante isso. Chaves estrangeiras compostas `(org_id, agent_id)` impedem referência entre empresas. Sem RLS do Postgres: isolamento no código.
- **Relações principais**:
  - `agents` → `agent_scopes` → `connector_connections`
  - `agents` → `agent_skills` → `skills` (+ `skill_revisions`, `skill_files`)
  - `agent_runs` → `agent_run_steps`, `usage_records`, `approvals`
  - `routines` (por agente), `context_items` (memória)
  - `agent_groups` (departamentos), `marketplace_listings`, `marketplace_installs`
- **Evolução**: a tabela começou com 12 colunas (`0000_init.sql`) e cresceu migração a migração.
- **Versionamento**: **não há versões nem fluxo rascunho/publicação do agente.** Existe:
  - mudanças de instrução propostas por um agente ficam em `context_proposals` como diff, e um humano aceita ou rejeita;
  - `audit_log` registra edições;
  - skills têm revisões só de inserção (`skill_revisions`);
  - ações de agente podem ser desfeitas numa janela de tempo;
  - exclusão é lógica (soft delete).
- **`clients/000-exemplo`**: "cliente" é uma instalação white-label (nome do produto, cor), não um inquilino. Pode trazer um módulo que só **adiciona** comportamento.

## 4. O motor (como uma mensagem vira resposta)

1. Mensagem chega. `messages.ts` resolve @menções e enfileira `message.posted` **na mesma transação** da mensagem.
2. `dispatch.ts` cria um `agent_runs` por agente e enfileira `agent_run.execute`.
3. Sem @menção, um **roteador** decide quem responde: código escolhe candidatos (membros do canal com auto-resposta), um modelo barato dá notas com saída estruturada, código aplica um limite e escolhe no máximo 2 agentes. A decisão fica salva.
4. `executeRun` (`packages/engine/src/executor.ts`) executa como **máquina de estados persistida**: `queued → running → (waiting_approval | waiting_input → running)* → done | failed`. Monta o contexto, chama o modelo, executa ferramentas pelo **Tool Gateway**, grava o transcript (só inserção) a cada turno. Repete até o modelo terminar (limite de 200 turnos).

Peças de apoio:

- **Model Gateway** (`packages/engine/src/gateway.ts`): **único caminho até um LLM**. Reserva orçamento antes da chamada, registra custo por empresa, agente e execução, só decifra chaves no servidor.
- **Interface "brain"**: `run(turn, io) → AsyncIterable<BrainEvent>` com eventos `text_delta`, `tool_call`, `usage`, `done`. Modelo via API e CLIs (Claude Code, Codex) usam as mesmas ferramentas e aprovações.
- **Streaming**: a UI recebe eventos `agent.thinking`, `agent.tool`, `agent.typing`; a resposta completa é publicada uma vez. Não há streaming token a token para a UI.
- **Contexto**: prefixo estável do prompt para aproveitar cache; ferramentas principais sempre listadas e o resto sob demanda (`find_tools`/`use_tool`); resultados antigos viram marcadores e passos antigos são resumidos acima de 90% da janela.
- **Multiagente**: `ask_agent` (consulta privada, até 2 níveis, sem ciclos), `tell_agent` (dispara e esquece), `hand_off` (devolve ao solicitante), contador de saltos contra ping-pong. Cada pessoa tem um agente coordenador ("braço direito"). **Delegar nunca concede permissão.**

## 5. Ferramentas, conectores e skills

- **Ferramenta** (`packages/engine/src/tools/types.ts`). Exemplo resumido:

  ```ts
  { name: "search_context",
    description: "Search this organization's messages, ...",
    scope: "context:read",
    inputSchema: { type: "object",
      properties: { query: { type: "string", minLength: 1, maxLength: 500 } },
      required: ["query"], additionalProperties: false },
    async execute(input, ctx /* db, orgId, agentId, runId, channelId */) {
      return { content: "..." }; } }
  ```

  Flags: `sensitive` (exige aprovação), `external` (saída tratada como dado, não instrução).
- **Tool Gateway** (`packages/engine/src/tools/gateway.ts`): **único caminho de uma chamada de ferramenta até a execução**:
  1. acha a ferramenta pelo nome;
  2. confere o escopo em `agent_scopes` **no banco, a cada chamada**;
  3. valida a entrada contra o JSON Schema;
  4. aplica a política da execução e os guardrails;
  5. se sensível, cria um registro em `approvals` e pausa;
  6. grava passos e auditoria.
- **Conectores em duas camadas**: a empresa conecta um servidor MCP uma vez; cada agente recebe um subconjunto de escopos. Ferramentas de um MCP desconhecido ficam ocultas até um admin classificar cada uma como leitura, escrita ou exige aprovação.
- **Habilitar por agente**: só quem tem `manage_agents`. O dono só pode restringir. O agente pode pedir permissão (`request_permission`) e um admin aprova.
- **Skills**: formato `SKILL.md` com arquivos de apoio. Importa de zip ou link do GitHub. O prompt lista só nome e descrição; o conteúdo carrega sob demanda (`load_skill`). Scripts nunca rodam no servidor. Uma execução bem-sucedida pode virar skill.

## 6. Conhecimento (RAG) e memória

- **Índice híbrido único** `search_documents` (`packages/db/src/schema/context.ts`): uma linha por mensagem, memória, arquivo, página de wiki; busca textual (`tsvector`) + vetor (`vector(1024)`, HNSW) combinadas por Reciprocal Rank Fusion. **Visibilidade aplicada no SQL** (`channel_ids`).
- **Não há RAG de documentos em pedaços (chunks).** Arquivos são indexados por título + trecho; o conteúdo é lido sob demanda por ferramenta (PDF, docx, xlsx). Para nós, que temos muita documentação técnica, isso seria uma lacuna.
- **Memória** (`context_items`): fatos, decisões, lições, notas, resumos, com confiança, evidência e decaimento de relevância. Nova versão substitui a antiga sem apagar. Um job de reflexão extrai itens das conversas. Promover memória a instrução exige aprovação humana. Ferramentas: `search_context`, `remember`, `forget`, `save_how_to`.

## 7. Automações

- **Rotina** = agente + prompt + destino (canal, DM, Drive) + gatilho (`packages/db/src/schema/work.ts`):
  - agenda escrita em português ("toda segunda às 9h"), que um modelo barato converte em cron;
  - horário único;
  - evento (GitHub, Sentry, e-mail chegando, evento de conector);
  - webhook `/api/hooks/<token>` (token guardado só como hash, segredo de assinatura opcional, idempotência de 24 h).
- **Nível de acesso**: `read` (padrão: olha e informa) ou `act`. Cooldown e pausa automática após falhas repetidas.
- **Quem cria**: o usuário num editor ou o agente pela ferramenta `create_routine`.
- **Execução**: job `routine.run` na outbox. A rotina **age em nome de ninguém**: não pode postar em outros lugares nem gerenciar rotinas; escritas em apps conectados viram cartões de aprovação. Uma pessoa pode pré-aprovar uma chamada exata para uma execução futura. `UNIQUE(routine_id, at)` impede disparo duplo.
- **Extras**: e-mail próprio do agente (Cloudflare Email Worker), **bot de reunião** que entra em Google Meet ou **Microsoft Teams** só para ouvir e gerar ata, "missões" longas em computador conectado.

## 8. Canais

- Web (canais estilo Slack, DMs, threads), WhatsApp (Evolution Go ou API oficial da Meta), e-mail (Gmail/Outlook via Composio ou IMAP/SMTP), app mobile (Expo), desktop (Electron), extensão do Chrome.

## 9. Times, permissões e compartilhamento

- **Papéis somam**: uma pessoa tem vários `org_roles`, e cada papel concede chaves de permissão (`packages/engine/src/permissions.ts`): `talk_to_agents`, `create_agents`, `manage_agents`, `approve_actions`, `manage_routines`, `manage_connectors`, `view_audit`... Ninguém concede o que não tem. Todo membro pode criar agentes.
- **Compartilhar um agente**: **público** (todos, pessoas escolhidas, papéis ou só o dono) diz quem conversa; **editores** dizem quem altera; `consultable` diz se outros agentes podem consultá-lo; **grupos** funcionam como departamentos.
- **Marketplace**: anúncios de bots e skills com instruções, conhecimento e skills; visibilidade da empresa ou pública. Importação e exportação de agentes.
- **Auditoria**: `audit_log` com mudanças de pessoas e toda chamada relevante de ferramenta, entradas mascaradas, **encadeado por hash** (`seq`, `prev_hash`, `hash`) e só inserção.
- **Humano no circuito**: registro em `approvals` com ferramenta, parâmetros, `action_hash` reconferido antes de executar, motivo obrigatório (`why`), validade de 24 h e execução no máximo uma vez. Por agente: aprovar `always | risky | never`. Regras "aprovar sempre" por pessoa. Cartões `ask_user` pausam a execução até alguém responder.

## 10. Segurança

- **Segredos com envelope encryption**: cada segredo com AES-256-GCM e chave própria, embrulhada por chave derivada (HKDF) de um segredo mestre ou por KMS. Rotação de chave. Só os 4 últimos caracteres aparecem.
- **Cofre** de logins que agentes usam.
- Ferramentas do servidor são TypeScript no próprio processo. Código só roda em "computadores conectados" via runner.
- Guardrails: botão de emergência (kill switch), listas de domínios e destinatários permitidos, DLP (auditar, aprovar, bloquear ou mascarar).
- Contra prompt injection: texto externo embrulhado em `<external_data>`, HTML oculto removido. Proteção SSRF em URLs. Memória recusa texto que parece credencial.

## 11. O que levar para a nossa Central

1. **Agente como linha no banco** + templates em Markdown/YAML para o catálogo. Colunas **dono / público / editores** são a base do compartilhamento.
2. **Conectores em duas camadas**: TI conecta um MCP uma vez; cada agente recebe um subconjunto. Admin classifica ferramentas desconhecidas.
3. **Tool Gateway e Model Gateway únicos**: escopo, validação, aprovação e auditoria em toda chamada; orçamento e custo por agente e usuário em toda chamada de LLM.
4. **Aprovações presas a um hash da ação**, motivo obrigatório, nível de aprovação por agente.
5. **Fila na própria tabela do Postgres** (outbox). Encaixa no nosso Node + Postgres sem Redis. (`pg-boss` faz o mesmo pronto.)
6. **Execuções como máquina de estados persistida** com passos e transcript: retomável e dá o "feed de atividade" de graça.
7. **Rotinas**: agente + prompt + gatilho + nível `read`/`act`. Execução não assistida age em nome de ninguém.
8. **Skills `SKILL.md`** carregadas sob demanda.
9. **Busca híbrida no Postgres** (tsvector + pgvector + RRF) com visibilidade no SQL. Precisaríamos adicionar chunking de documentos.
10. **Chaves criptografadas em envelope** e **auditoria encadeada por hash**.

## Exagero para um MVP interno

"Computadores conectados" e controle de navegador/desktop, missões, documentos colaborativos (Yjs), portal de clientes, WhatsApp, bot de reunião, e-mail próprio de agente, marketplace público, memória autoaprendente com confiança/evidência, roteador por LLM, 14 idiomas, apps mobile/desktop/extensão, auto-update, evidências ISO 42001.

## Lacunas em relação ao que precisamos

- Sem login Microsoft/Entra ID (nós já temos).
- Sem RAG de documentos em chunks.
- Sem versões e rascunho/publicação de agente (a Central atual já tem "propor → aprovar").
- Stack Bun + Hono + Drizzle (nós: Node + Fastify + `pg`).

Não analisado linha a linha: `executor.ts`, `tools/gateway.ts`, `router.ts`, fluxos de UI.
