# Inspirações de produto e ferramentas disponíveis

Pesquisa feita em 2026-12-08. Fontes no fim de cada item. Licenças e versões mudam rápido: confirme antes de adotar.

## 1. Inspirações de produto (sem código público)

Nenhum dos três tem código aberto. Servem como referência de produto e UX, não de implementação.

### Grok Bot (SpaceXAI, ex-xAI)

- Beta desde 2026-08-11. Cada bot é um agente persistente com computador próprio na nuvem (desktop, arquivos, terminal), memória, rodando 24/7.
- **Rotinas**: o usuário demonstra a tarefa uma vez, salva e refina depois. Disparo por agenda (cron) ou por evento em outro app (thread do Slack, PR do GitHub).
- **Delegação**: um bot "Chief of Staff" coordena bots especialistas.
- **Permissões em linguagem natural**: um agente revisor separado permite, bloqueia ou escala cada ação.
- Usa MCP, plugins e skills. Times têm SSO, marketplace interno de skills/plugins e analytics de uso compartilhado.
- Antecessor: "Grok Automations" (2026-07-16): descreve um trabalho uma vez, roda por agenda ou quando chega um e-mail.
- Clones open-source: `elie222/rakazo` (Apache-2.0), `CopilotKit/OpenBot` (não confundir com `nightly-labs/openbot`).
- O que levar: **galeria de templates por função**, **rotinas com gatilho de agenda/evento**, **delegação entre agentes**, **regras de permissão checadas por revisor**, **marketplace interno**.
- Fontes: https://grok.com/guides/bot/grok-bot-101 , https://venturebeat.com/ai/spacexais-grok-bot-turns-agents-into-persistent-digital-coworkers-that-can-operate-your-apps-for-120-per-month/

### Dots (OpenAI, DevDay 2026-09-29)

- Agentes sempre ligados, cada um com computador e navegador próprios na nuvem. Aprendem preferências com feedback e mantêm notas próprias. Plugins ligam a mais de 4.000 apps.
- **Custom Rules**: cada ação é "permitir", "pedir aprovação" ou "bloquear".
- **Activity View**: feed do que o agente está fazendo. Revisão automática de ações arriscadas.
- Para empresas, "specialist dots" (piloto): cada agente tem identidade e credenciais próprias. Integração com Microsoft Agent 365 anunciada.
- Clones: `CopilotKit/OpenDots`, `composio-community/open-dot`.
- O que levar: **regras permitir/aprovar/bloquear por ferramenta**, **feed de atividade por agente**, **identidade própria do agente (Entra)**.
- Fontes: https://openai.com/index/introducing-dots/ , https://techcrunch.com/2026/09/29/openai-launches-dots-its-bubbly-agentic-avatar/

### Muse (Meta, 2026-09-08)

- Agente pessoal para consumidor (web, iOS, Android, WhatsApp).
- Cada usuário tem uma VM isolada. Um agente "Sentinel", isolado do agente principal, controla o tráfego de saída para a internet (detalhe vindo de cobertura secundária).
- Conectores liberados um a um pelo usuário. Sem API, o agente usa o navegador.
- Sugestões proativas, **medidor de uso visível**, nome/avatar/estilo personalizáveis.
- Clones: `CopilotKit/openmuse` (MIT, alpha), `nano-muse/nanoMuse` (GPL-3.0).
- O que levar: **camada de política separada do agente**, **conectores concedidos por usuário**, **medidor de custo/uso visível**.
- Fontes: https://techcrunch.com/2026/09/08/meta-debuts-its-muse-ai-agent-will-consumers-trust-it/ , https://github.com/CopilotKit/openmuse/wiki

## 2. Frameworks de agente em TypeScript

| Opção | Licença | Para nós |
|---|---|---|
| **Vercel AI SDK 7** | Apache-2.0 | Melhor base de baixo nível para API Node. Independente de provedor. `WorkflowAgent` com execuções duráveis, aprovação de ferramenta, telemetria, MCP. Exige Node 22+. |
| **Mastra 1.x** | Core Apache-2.0; `ee/` comercial | Agentes, workflows, memória, RAG, evals, storage Postgres. **Atenção**: Agent Builder (no-code), SSO/RBAC do Studio ficam em `ee/` e exigem licença paga em produção. Usar só o core. |
| LangGraph.js / LangChain.js v1 | MIT | Só se precisarmos de grafos complexos. Mais conceitos para aprender. |
| OpenAI Agents SDK JS | MIT | Bom, mas puxa para OpenAI (tracing padrão na OpenAI). |
| Claude Agent SDK (TS) | Termos comerciais Anthropic | Encapsula o Claude Code (arquivos, terminal, subagentes, skills). Bom para "agentes poderosos" que mexem em arquivos/código. Pesado como runtime geral. Só autenticação por API key. |
| Google ADK TS | Apache-2.0 | Natural com Gemini/GCP. |
| VoltAgent | MIT | Alternativa menor ao Mastra. |
| Vercel eve (beta) | — | Ideia interessante: "um agente é uma pasta" com instruções, ferramentas, skills e agendas. |

Microsoft Agent Framework 1.0 é só .NET e Python: não serve para nossa API Node.

Fontes: https://vercel.com/blog/ai-sdk-7 , https://mastra.ai/docs/agent-builder/access-control , https://docs.langchain.com/oss/javascript/releases/langgraph-v1 , https://code.claude.com/docs/en/agent-sdk/overview

## 3. Protocolos

- **MCP (Model Context Protocol), spec 2026-07-28**: padrão de fato para ferramentas. Agora stateless (roda atrás de load balancer comum). Extensão **Enterprise-Managed Authorization**: a empresa libera acesso a servidores MCP centralmente pelo IdP (Entra). Recomendação: **toda ferramenta/integração vira um servidor MCP**. https://blog.modelcontextprotocol.io/posts/2026-07-28/
- **A2A (Agent2Agent)**, v1.0 em março 2026, Linux Foundation. Suportado por Azure AI Foundry, Copilot Studio, AWS Bedrock. Serve para expor nossos agentes a outras plataformas depois. Não é MVP.
- **ACP (Agent Client Protocol)**, Zed/JetBrains: liga agentes de código a editores. É o que o OpenBot usa. Não serve para um hub web.

## 4. Plataformas prontas (adotar em vez de construir?)

| Plataforma | Licença | Observação |
|---|---|---|
| **LibreChat** | MIT | Node + React + MongoDB. v0.8.8 (2026-09-30): construtor de agentes, marketplace com compartilhamento por lista de acesso, grupos do Entra ID, MCP com OAuth, skills, aprovação de ferramentas, "Scheduled Chats" (beta). **Melhor candidata a benchmark.** Verificar issue #9813 (permissões de compartilhamento). |
| Open WebUI | BSD com cláusula de marca | Grátis mantendo a marca. Backend Python. |
| Dify | Apache-2.0 + condições | Proíbe multi-tenant sem permissão e remoção do logo. SSO só enterprise. Python. |
| Flowise | Apache-2.0 exceto pasta enterprise | TypeScript. Da Workday desde 2025. |
| n8n | Sustainable Use License | Uso interno permitido, inclusive agentes. SSO/OIDC pago. Bom como camada de integração/gatilhos. |
| Langflow | MIT | Python. Vários CVEs em 2026: usar 1.11+. |
| AnythingLLM | MIT | Foco em RAG/chat com documentos. |
| Onyx | MIT core, `ee/` comercial | Busca corporativa + agentes. |

## 5. Automações (execuções agendadas e por gatilho)

| Opção | Licença | Para nós |
|---|---|---|
| **pg-boss v12** | MIT | Usa o Postgres que já temos. Cron, retries, dashboard. Node 22.12+. **Recomendado para começar.** |
| BullMQ | MIT (Pro pago) | Exige Redis/Valkey. |
| Trigger.dev v4.5 | Apache-2.0 | Self-host com Postgres + Redis. Para execuções longas e duráveis. Próximo passo se pg-boss ficar curto. |
| Inngest | SSPL | Preferir só como SaaS. |
| Temporal | MIT | Muito robusto, pesado de operar. |

## 6. Conhecimento (RAG)

- **pgvector 0.8.x** no Postgres atual. `halfvec` com HNSW até 4.000 dimensões. Iterative index scans corrigem buscas filtradas (ex.: filtrar por agente/permissão).
- **Embeddings**: Azure OpenAI `text-embedding-3-large` (região Brazil South) ou Qwen3-Embedding self-hosted (2º lugar no benchmark de português MTEB-BR de julho 2026; gemini-embedding-001 é o 1º). https://arxiv.org/pdf/2607.04581
- **Parsing de documentos**: **Docling** (MIT, self-host, bom para PDF/Office). Unstructured tem versão OSS. LlamaParse é só SaaS (documento sai da rede).

## 7. Gateway de LLM, custo e observabilidade

- **Começar sem gateway separado**: registro de provedores do AI SDK + log de tokens/custo no Postgres por usuário e por agente.
- **Langfuse** (MIT, agora da ClickHouse): traces de LLM. Self-host exige ClickHouse.
- **LiteLLM** (MIT core): **atenção de segurança**: versões PyPI 1.82.7 e 1.82.8 foram comprometidas em 2026-03-24 (CVE-2026-33634). Se usar, fixar versão e digest da imagem.
- Portkey: comprado pela Palo Alto Networks (maio 2026), futuro incerto. Helicone: em modo manutenção, evitar. OpenRouter: SaaS, dados saem do Brasil.
- Convenções OpenTelemetry GenAI ainda em "Development": nomes de atributos podem mudar.

## 8. Ecossistema Microsoft (relevante para empresa M365)

- **Microsoft 365 Agents SDK para JavaScript** (`@microsoft/agents-hosting`, `@microsoft/agents-hosting-express`): caminho suportado para colocar um agente Node no **Teams**, no Microsoft 365 Copilot e em web chat. SSO via Graph e chamadas on-behalf-of. Bot Framework acabou em 2025-12-31. Um endpoint pode rotear para todos os agentes da Central. https://learn.microsoft.com/javascript/api/overview/agents-overview
- **Copilot Studio**: construtor low-code da Microsoft. Cobra por créditos (US$ 200 por 25.000 créditos/mês ou US$ 0,01 por crédito). Suporta MCP e A2A. Já é uma "camada" no catálogo atual.
- **Foundry Agent Service**: agentes hospedados (só Python/.NET), MCP, A2A em preview, publicação em Teams/Copilot. Dados podem ficar em Brazil South.
- **Agent 365** (GA 2026-05-01): registro e plano de controle de agentes sobre Entra Agent ID. Futuro: registrar nossos agentes lá.
- **Copilot connectors** (ex-Graph connectors): para levar conteúdo nosso ao Copilot.

## 9. Execução isolada de código (sandbox)

Só necessário se agentes forem rodar código ou mexer em arquivos.

- **Azure Container Apps dynamic sessions**: gerenciado, isolamento Hyper-V, sem rede de saída por padrão. Mais natural para nós.
- E2B (Apache-2.0, Firecracker): self-host exige Terraform + Nomad; senão SaaS.
- Daytona: desenvolvimento open-source congelado em junho 2026. Evitar self-host.
- `kubernetes-sigs/agent-sandbox`: gVisor/Kata em Kubernetes.

## 10. Não verificado

Preço do Grok Bot (fontes divergem), se a issue #9813 do LibreChat foi resolvida, se Teams SDK e publicação do Foundry estão GA ou preview hoje, existência de "Brazil Data Zone" no Foundry, licenças dos clones CopilotKit e Rakazo.
