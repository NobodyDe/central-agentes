# LibreChat como base e escolha do banco de dados

Data: 2026-12-08. Código lido sem executar. Repositório: https://github.com/danny-avila/LibreChat (demo: https://chat.librechat.ai).

> **Licença MIT.** Diferente de OpenBot e DougBot, **podemos usar, modificar e embutir o código** sem obrigações além de manter o aviso de copyright.

## 1. Tecnologias

| Camada | Tecnologia |
|---|---|
| Backend | Node + Express 5. `api/` (JavaScript legado) + `packages/api/src` (TypeScript novo) |
| Agentes | `@librechat/agents` sobre LangGraph (`@langchain/langgraph`) |
| Frontend | React 18 + Vite, Radix + Ariakit + Tailwind 4, Recoil + Jotai + React Query (não é shadcn) |
| Banco | **MongoDB 8 via Mongoose**, ~60 schemas em `packages/data-schemas/src/schema/` |
| Busca | Meilisearch (conversas e mensagens) |
| RAG | Serviço Python `rag_api` + **Postgres/pgvector** só como base de vetores |
| Cache/filas | Redis opcional (streams retomáveis, várias réplicas, agendamentos) |
| Canais | Slack (`packages/channel-gateway`). **Sem Teams** |
| Deploy | docker-compose (api, admin-panel, mongodb, meilisearch, vectordb, rag_api), Helm, OpenTelemetry, Langfuse |

## 2. O que é um agente

Schema Mongoose em `packages/data-schemas/src/schema/agent.ts`:

- **Identidade e modelo**: `name, description, instructions, avatar, provider, model, model_parameters`.
- **Ferramentas**: `tools` (nativas + MCP), `actions` (APIs OpenAPI), `mcpServerNames`, `tool_options` (aprovação por ferramenta).
- **Conhecimento**: `tool_resources` (arquivos para busca/RAG, interpretador de código).
- **Skills e memória**: `skills`, `skills_enabled`, `memory_scope`.
- **Multiagente**: `edges` (handoffs e cadeias), `subagents`.
- **Catálogo**: `category`, `is_promoted`, `conversation_starters`, `favoriteCount`, `author`.
- **Versões**: `versions` guarda snapshots do agente dentro do próprio documento.

## 3. Compartilhamento

- ACL em `packages/data-provider/src/accessPermissions.ts`: quem recebe = `USER | GROUP | PUBLIC | ROLE`; nível = `VIEWER | EDITOR | OWNER` (para agentes, prompts, servidores MCP).
- **Grupos do Entra ID** mapeados (`group.ts` com `source` + `idOnTheSource`), seletor de pessoas via Graph.
- Permissões por papel no `librechat.yaml`: `agents: use / create / share / public`.
- Marketplace: categorias, agentes promovidos, favoritos.

## 4. Execução, MCP e aprovações

- Mensagem → `api/server/controllers/agents/request.js` → `client.js` → grafo do `@librechat/agents`. Streaming retomável.
- MCP com OAuth por usuário (`packages/api/src/mcp/`, `packages/api/src/oauth`).
- Aprovação de ferramenta: "sempre perguntar", "uma vez por chat", "uma vez e depois sempre". Regra do admin prevalece.
- API compatível com OpenAI para chamar agentes de fora (`openai.js`, `agentApiKey.ts`).

## 5. Outros recursos

- **Rotinas ("Scheduled chats")**: existem, mas **experimentais e desligadas por padrão**. Horária, diária, dias úteis, semanal, cron. Sem construtor visual de workflow.
- **Skills** `SKILL.md`, sincronizáveis do GitHub. **Memória** por usuário. **Arquivos** em disco, S3 ou Azure Blob.
- **Login**: Entra ID via OIDC (`OPENID_ISSUER`, `OPENID_REQUIRED_ROLE`, `OPENID_ADMIN_ROLE`), SAML, LDAP.
- Auditoria (`auditLog`), consumo de tokens (`transaction`, `balance`).

## 6. O que falta para a nossa Central

1. Métrica de ROI (horas economizadas): só tem tokens.
2. Fluxo **propor → aprovar** de agente: publicar depende só de permissão do papel.
3. Canal Teams.
4. Postgres para os dados principais.
5. Automações maduras (hoje experimental).
6. Frontend diferente do nosso padrão (shadcn).

## 7. Custo de usar como base

- Código grande: ~395 mil linhas em `packages/api/src`, ~107 mil em `data-schemas`, ~86 mil em `api/`, frontend provavelmente acima de 200 mil.
- Muito configurável por `librechat.yaml` (+2.000 linhas de exemplo): modelos, MCP, interface, marca, memória, agendamentos.
- **Fork = alto custo de manutenção**: o projeto muda rápido; cada atualização vira conflito.
- Recomendação do analista: **usar o LibreChat sem fork** (configurado por yaml/env/MCP) e construir o que falta num serviço nosso ao lado.

## 8. Banco de dados: relacional ou não relacional?

### Resposta curta

**Depende de qual caminho for escolhido. As duas opções são válidas, mas por motivos diferentes:**

- **Se o LibreChat for o motor** (Caminho C): **MongoDB é obrigatório para ele.** O MongoDB está amarrado em todo o código (~60 schemas Mongoose, checkpoints do LangGraph só em Mongo). O suporte a Postgres é um piloto que cobre só favoritos. Trocar levaria meses e quebraria toda atualização. Cosmos DB e FerretDB não são testados pelo projeto: usar MongoDB real (self-hosted ou Atlas no Azure).
- **Se construirmos o runtime próprio** (Caminho B): **PostgreSQL (relacional).**

### Por que Postgres no nosso código

| Critério | PostgreSQL | MongoDB |
|---|---|---|
| Já usamos | **Sim** (API atual, migrações, scripts, equipe) | Não |
| Permissões (usuário × grupo × agente × nível) | Joins e chaves estrangeiras garantem consistência | Feito na aplicação |
| Auditoria, aprovações, custos, ROI | Relatórios SQL diretos | Aggregation pipeline, mais trabalho |
| Vetores (RAG) | **pgvector no mesmo banco** | Atlas Vector Search (só Atlas) ou banco extra |
| Fila/rotinas | **pg-boss no mesmo banco** | Precisa Redis ou outra ferramenta |
| Campos flexíveis do agente | **JSONB** cobre isso | Natural |
| Referências usadas | DougBot (Postgres + pgvector) | LibreChat |

O argumento clássico do MongoDB (esquema flexível) é coberto pelo JSONB do Postgres. Os dados da Central são fortemente relacionais (usuários, grupos, agentes, permissões, versões, execuções, custos). Um banco só (Postgres + pgvector + pg-boss) significa menos infraestrutura.

### Arquitetura híbrida (se o LibreChat for adotado)

```
LibreChat (MongoDB, sem fork)   <- conversar, construir e compartilhar agentes
        ^  API OpenAI-compatível / MCP / mesmo login Entra
        |
Central (Fastify + PostgreSQL)  <- catálogo, propor -> aprovar, ROI, métricas, governança
```

Cada sistema fica com o banco natural dele. A Central não grava no Mongo do LibreChat; integra por API.

## 9. Recomendação atualizada

1. **Fazer o spike do LibreChat** (1–2 dias) com login Entra, um agente com MCP e compartilhamento com um grupo. Ver se a experiência atende os colaboradores.
2. Se atender: **híbrido** (LibreChat + Mongo como motor; Central + Postgres como catálogo/governança/ROI).
3. Se não atender (UX, Teams, automações, controle): **runtime próprio em Postgres** (Caminho B), usando LibreChat como referência de código MIT para partes específicas (ACL, MCP, aprovações).

Não verificado: comportamento em execução (nada foi rodado), `promotion.js`, sincronização de grupos Entra por dentro, cada backend de armazenamento de arquivo.
