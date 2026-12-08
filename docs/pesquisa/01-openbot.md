# OpenBot (nightly-labs/openbot)

Repositório: https://github.com/nightly-labs/openbot
Análise feita lendo o código (nada foi executado). Caminhos relativos à raiz do repositório.

> **Licença: PolyForm Noncommercial 1.0.0.** Uso comercial não é permitido, e isso inclui uso interno por empresa com fins lucrativos. **Não podemos copiar código.** Tudo abaixo serve só como referência de conceitos, modelos de dados e arquitetura.

## Resumo em uma frase

App **desktop** (Electron) "local-first" onde cada agente é um colega de IA persistente, com pasta de trabalho própria, conversa própria, fila de mensagens, rotinas agendadas e conversa com outros agentes. O OpenBot **não implementa o próprio loop de LLM**: ele orquestra agentes de terceiros (Codex, Claude Code, Grok CLI, Gemini, Cursor etc.) rodando como subprocessos na máquina do usuário.

## 1. Tecnologias

| Camada | Tecnologia |
|---|---|
| Linguagem | TypeScript em tudo |
| Desktop | Electron (Node ≥ 24), Bun como gerenciador de pacotes |
| UI | SolidJS 2, Tailwind 4, Kobalte, lucide-solid. Mobile em Expo React Native |
| Backend interno | Effect 4 (serviços), Zod 4 (schemas de ferramentas) |
| Banco local | SQLite nativo do Node (`node:sqlite`), um arquivo `openbot.db` |
| Nuvem (contas, marketplace) | Cloudflare Workers + D1 (SQLite) + R2 + Durable Objects |
| Relay de integrações | "Signal" (`remote/api`): Bun + Elysia, sinalização WebRTC e relay de Slack/Discord/Telegram/webhooks |
| IA | `@anthropic-ai/claude-agent-sdk`, `@agentclientprotocol/sdk` (ACP), `@modelcontextprotocol/sdk` (MCP). Codex via JSON-RPC do App Server |
| Filas | Sem broker externo: tabelas SQLite + `p-queue` + mutex |

## 2. O que é um agente no OpenBot

Tipo central: `AgentSummary` em `packages/contracts/src/ipc-agents.ts` (resumido):

```ts
interface AgentSummary {
  id; name; title; description;
  provider; model; reasoningEffort; backupModels?;      // runtime e failover
  access?: "full" | "workspace"; additionalFolders?;      // permissão de arquivos
  memory?; allowAutomation?; computerUse?;
  busyMessageMode?: "queue" | "steer";                    // o que fazer se chega msg com agente ocupado
  threadId; workspacePath;
  avatarSeed; avatarHue; avatarUrl;
  marketplaceSource?: { listingId; versionId; version; skillIds; routineIds };
}
```

Um agente é a soma de:

- **Perfil**: nome, cargo (title), descrição, avatar.
- **Runtime**: provedor, modelo, esforço de raciocínio, modelos reserva (failover).
- **Instruções (prompt de sistema)**: **não ficam no registro**. Ficam num arquivo `AGENTS.md` na raiz da pasta do agente (`src/backend/agent/workspace-instructions.ts`). Toda edição mostra antes/depois com botão Desfazer (`instructions-changes.ts`).
- **Pasta de trabalho**: `~/OpenBot/Agents/<id>`.
- **Skills**: pastas com `SKILL.md` dentro da pasta do agente.
- **Rotinas**: instruções agendadas ou disparadas por webhook.
- **Memórias**: fatos curtos (`projection_agent_memories`), origem `automatic` ou `manual`.
- **Chaves de API/segredos** por agente (`src/backend/agent-api-keys.ts`).
- **Servidores MCP**: globais da máquina, não por agente.

O prompt final é montado em tempo de execução (`src/backend/agent/developer-instructions.ts`).

## 3. Como os agentes são salvos

- **Event sourcing em SQLite**: `orchestration_events` é um log só de inserção; `orchestration_command_receipts` garante idempotência. As tabelas de leitura (`projection_*`) são reconstruídas a partir dos eventos.
- **Registro do agente**: `projection_agents(agent_id, thread_id, model, sort_order, agent_json JSON, ...)`. O agente é um **blob JSON**: campo novo não precisa de migração.
- **Eventos do agente** (`src/backend/agent-store.ts`): `agent.created`, `agent.updated`, `agent.model-changed`, `agent.duplicated`, `agent.hidden`, `agent.restored`, `agent.avatar-updated`...
- **Outras tabelas**: conversas (`projection_threads`, `projection_turns`, `projection_thread_messages`), fila (`projection_mailbox_messages`, `projection_deliveries`), rotinas (`projection_agent_routines`, `projection_routine_triggers` com `next_run_at`, `projection_routine_runs` com status e `UNIQUE(trigger_id, scheduled_for)` para nunca rodar duas vezes).
- **Migrações**: 72 em TypeScript (`src/backend/migrations/`).
- **Em disco**: pasta por agente, pasta compartilhada `~/OpenBot/Shared`, transferências de arquivo com manifesto (dono, destinatários, SHA-256).
- **Formato de importação/exportação** (`src/main/agent-import-manifest.ts`): um zip com `openbot-import.json` (`format: "openbot-agent-import"`, `version: 1`) e por agente: avatar, skills, arquivos, rotinas e memórias. Regra de evolução: só adicionar campos opcionais e subir `version` quando o significado mudar.
- **Importação de outros produtos**: existe uma skill que roda *dentro do Grok Bot* (`resources/agent-import/grok-bot/SKILL.md`) e exporta os agentes de lá: remove segredos, resume o histórico em até 50 memórias.

## 4. Criação de agente por prompt

- **Fluxo atual (por conversa)**: o usuário pede a qualquer agente "crie um agente que...". O agente chama a ferramenta `openbot.create_agent` (schema Zod em `src/backend/agent/profile-tools.ts`), depois refina com `update_profile`, `install_local_skill`, `create_routine`. Regras: validação antes de gravar; **o agente novo herda os limites de acesso de quem criou**; um agente só pode **restringir** acesso, nunca ampliar.
- **Fluxo de rascunho (formulário)**: `generateProfile` (`profile-generation.ts`) roda o modelo sem ferramentas e pede um JSON `{name, title, description, avatarSeed, ...}`. O usuário revisa o rascunho antes de salvar. O prompt diz para tratar o texto do usuário como dado, não como comando.

## 5. Como funciona a execução

1. **Toda entrada vira mensagem numa caixa postal** (`src/backend/mailbox-store.ts`): mensagem do usuário, de outro agente, de rotina ou de webhook. Cada destinatário recebe uma "entrega" (delivery) com chave de idempotência.
2. **Um único agendador por agente** (`drain-scheduler.ts`) decide quando iniciar um turno. Se o agente está ocupado, a nova mensagem espera na fila ou "redireciona" o turno atual (`queue` / `steer`).
3. Status da entrega: `queued | starting | running | completed | failed | interrupted | cancelled`. Fila pode ser pausada, retomada, cancelada. **À prova de crash**: estado gravado antes de começar; `boot-recovery.ts` retoma.
4. **Provedor**: todos atrás de uma interface `AgentClient` (`src/backend/agent-client.ts`) que declara capacidades (janela de contexto, modo de compactação, saída estruturada). Adaptadores: Claude (Agent SDK), Codex, ACP, Grok etc.
5. **Ferramentas próprias**: ~60 (`src/backend/openbot-tools.ts`). Só 11 ficam sempre visíveis; o resto é descoberto sob demanda via `tool_search`/`tool_call` para manter o prompt pequeno.
6. **Streaming**: o provedor emite eventos, o serviço grava no SQLite primeiro e só depois avisa a UI.
7. **Compactação de contexto**: ao chegar em 80% da janela (`CONTEXT_COMPACTION_THRESHOLD = 0.8`), resume a conversa ou rotaciona para sessão nova.
8. **Agente para agente**: ferramentas `send_message` e `list_agents`. Tarefa delegada exige resposta no formato Status / Resultado / Evidência (+ `Unblock:` se travado).
9. **Canais (grupo de agentes)**: chat com vários agentes e um líder. Roteamento primeiro determinístico (@menção, resposta a tarefa); senão o líder decide quem responde. Cada agente selecionado recebe sua própria tarefa, que pode ser parada, retomada ou reatribuída.

## 6. Skills, plugins e marketplace

- **Skill**: pasta com `SKILL.md` (YAML `name` + `description`, padrão Agent Skills). Agentes podem criar/revisar skills sozinhos; após ~20 turnos uma revisão em segundo plano sugere transformar padrões em skill.
- **Plugin**: um servidor MCP apresentado como "app" + skills + textos. Manifesto de exemplo (`resources/plugin-catalog/atlassian/1.0.0.json`):

  ```json
  { "slug":"atlassian","name":"Atlassian","version":"1.0.0",
    "prompts":[{"id":"prompt-assigned","text":"Which open Jira work items are assigned to me?"}],
    "apps":[{"server":{"transport":"http","url":"https://mcp.atlassian.com/v2/mcp",
             "auth":[{"id":"atlassian-oauth","kind":"link"}]}}],
    "skills":[] }
  ```

  Regra: **manifesto nunca contém segredo**; só declara onde a credencial entra, e o usuário digita o valor.
- **Catálogo oficial** (`marketplace/production-catalog/catalog.json`): 29 agentes prontos. Cada um: `{slug, name, title, category, description (= instruções completas), skills[], routines[{name, instruction, schedule:{kind:"weekdays", time:"09:00"}}]}`.
- **Marketplace comunitário** (D1): `marketplace_agents`, `marketplace_agent_versions`, `marketplace_skills`, `marketplace_skill_versions` com status `pending | approved | rejected`. **Um admin humano revisa cada envio.** Uma versão de agente só pode referenciar versões de skill já aprovadas.
- **Templates de agente**: snapshot de perfil + rotinas + referências de skill, **sem arquivos e sem memórias**. Publicação bloqueada se algum campo parecer segredo.

## 7. Automações

- **Rotina** = instrução + gatilho, presa a um agente ou canal (`packages/contracts/src/ipc-routines.ts`). Agendas: horária, diária, dias úteis, semanal, mensal, intervalo (mín. 3 min), cron, uma vez. Ou webhook.
- **Execução silenciosa**: se não há novidade, o agente chama `routine_no_update` e não manda mensagem.
- **Script de checagem**: um pré-script isolado pode responder `{"wakeAgent": false}` e evitar gastar uma chamada de LLM.
- **Execuções perdidas** (máquina desligada) seguem uma política configurável.
- **Webhooks**: URL própria por rotina, segredo `whsec_` padrão Standard Webhooks, mostrado uma vez.
- **Fluxos de rotina**: a resposta de uma rotina alimenta outros agentes.
- **Workflows**: canvas de passos (agente, modelo, condição, aprovação, saída) com gatilhos de agenda, webhook, GitHub, Slack, Discord, Telegram. Até 50 versões guardadas.

## 8. Integrações (Slack, Discord, Telegram, WhatsApp)

- Um bot compartilhado por plataforma. Eventos chegam ao relay público, que valida assinatura e repassa para a máquina do usuário por WebSocket.
- **Agente orquestrador**: um "Slack Orchestrator" é criado automaticamente, recebe cada conversa nova e delega ao agente mais adequado. Cada thread vira uma conversa separada.
- Botões de aprovação só respondem a quem pediu.
- Nova plataforma = implementar uma interface `MessagingDriver` (postar, editar, reagir, subir arquivo, histórico).

## 9. Multiusuário e compartilhamento

- Modelo "host": uma máquina (desktop ou servidor) é dona dos agentes; outras pessoas entram como membros (`owner | admin | member`) por convite. Login por código de e-mail; empresas podem usar OIDC + SCIM.
- **Permissão por agente** (`packages/contracts/src/ipc-agent-access.ts`): `AGENT_ACCESS_LEVELS = ["none", "view", "chat", "manage"]`.
  - `none`: não vê o agente.
  - `view`: lê conversas e arquivos.
  - `chat`: conversa, responde e aprova.
  - `manage`: altera configurações, rotinas, memórias, skills e publicação.
  - Atribuídas por um papel "Todos" + papéis customizados; vale o maior nível. Owner/admin sempre `manage`.
- **Proteção contra "confused deputy"**: cada mensagem entre agentes carrega `requesterIds`. Um agente trabalhando para alguém só alcança agentes com que essa pessoa pode conversar.
- Log de auditoria do servidor.

## 10. Segurança

- Padrão permissivo: `danger-full-access`, sem aprovação após consentimento inicial (aviso no README).
- Três níveis por agente: só pasta de trabalho / perguntar antes / acesso total.
- **Ferramentas destrutivas** (apagar agente, criar webhook) só podem ser disparadas por mensagem de uma pessoa, nunca por rotina, outro agente ou chat externo.
- Segredos criptografados (`safeStorage` do Electron), cofres externos (1Password, Bitwarden), redação de segredos nos logs.

## 11. O que levar para a nossa Central

1. **Agente = registro pequeno + instruções em Markdown + skills + rotinas + memórias.** Registro extensível (JSONB no Postgres). Instruções editáveis com diff e desfazer.
2. **Log de eventos + idempotência**: trilha de auditoria pronta, importante em ambiente corporativo.
3. **Fila por agente** com idempotência, status claros e recuperação após falha.
4. **Permissão por agente `none / view / chat / manage`** + papel "Todos" + grupos. Propagar quem pediu em chamadas entre agentes.
5. **Criação por prompt via ferramentas validadas** + rascunho revisável num formulário. Agente novo herda limites do criador.
6. **Marketplace com versões e revisão** (pendente/aprovado/rejeitado). Casa com o fluxo atual "propor → aprovar" da Central.
7. **Rotinas com tipos de agenda**, execução silenciosa, pré-checagem barata, webhooks com segredo, política de execução perdida.
8. **Interface única de provedor** com capacidades declaradas e modelo reserva.
9. **Descoberta de ferramentas sob demanda** e **agente orquestrador** para canais (Teams).
10. **Ações destrutivas só por pessoa**, nunca por automação.

## O que não serve para um hub web multiusuário

- Agentes são subprocessos de CLIs (Codex, Claude Code) usando o login pessoal do usuário. Num servidor precisamos de chaves de API/contas de serviço e, se houver execução de código, de sandbox por execução.
- SQLite num arquivo, pastas em `~/OpenBot`, banco compartilhado onde todo agente lê tudo: são de um usuário só. Precisamos de Postgres com isolamento por usuário/agente.
- MCP global da máquina, acesso total por padrão, P2P WebRTC até a máquina de alguém, `safeStorage` do Electron: precisam virar cofre no servidor, conexões MCP por usuário e um barramento central.
- Skills copiadas para pastas específicas de cada CLI só existem por causa das CLIs. No hub, skills viram registros versionados no banco.

Não analisado: código da UI, internals do mobile, `agent-service.ts` completo.
