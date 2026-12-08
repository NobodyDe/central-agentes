# Como replicar na nossa Central: conceitos, estado atual e caminhos

Documento de planejamento. **Nada aqui é decisão tomada.** Os modelos de dados abaixo são rascunhos para discussão, dependem das decisões em aberto (fim do documento).

## 1. O que é um agente (definição comum aos projetos analisados)

Nos dois projetos e nos produtos de referência (Grok Bot, Dots, Muse), um agente é a mesma coisa:

```
AGENTE = identidade      (nome, cargo, avatar, descrição)
       + instruções      (prompt de sistema, em Markdown)
       + modelo          (provedor + modelo + modelos reserva)
       + ferramentas     (o que ele pode fazer: buscar, ler, escrever, chamar APIs; hoje via MCP)
       + skills          (receitas reutilizáveis: SKILL.md carregado sob demanda)
       + conhecimento    (documentos que ele consulta: RAG)
       + memória         (fatos que aprendeu nas conversas)
       + gatilhos        (rotinas: agenda, webhook, evento)
       + permissões      (quem conversa, quem edita, o que precisa de aprovação)
```

E "rodar um agente" é sempre o mesmo loop:

```
entrada (mensagem / rotina / webhook)
  -> fila (uma execução por vez por conversa, idempotente)
  -> monta contexto (instruções + memória + trechos de conhecimento + histórico)
  -> chama o modelo
  -> modelo pede ferramenta? -> checa permissão -> (pede aprovação humana se sensível) -> executa -> volta ao modelo
  -> resposta final
  -> grava tudo (mensagens, passos, custo, auditoria)
```

## 2. Comparação lado a lado

| | **Central atual** | **OpenBot** | **DougBot** |
|---|---|---|---|
| Tipo | Web, catálogo | Desktop (Electron), local | Web, servidor self-hosted |
| Executa agentes? | **Não**: agente é um link externo (Copilot, Claude, TechLab) | Sim, delegando a CLIs (Codex, Claude Code...) | **Sim, loop próprio** |
| Stack | React + Vite + shadcn / Node + Fastify + `pg` | Electron + SolidJS / SQLite | React + Vite / Bun + Hono + Drizzle |
| Banco | Postgres | SQLite (local) + D1 (nuvem) | Postgres + pgvector |
| Login | **Microsoft Entra ID** + senha | Código por e-mail, OIDC | E-mail, Google, GitHub |
| Onde ficam as instruções | Não ficam (só campo "função") | Arquivo `AGENTS.md` na pasta do agente | Coluna `instructions` |
| Ferramentas | — | ~60 próprias + MCP global | Tool Gateway + escopos por agente + MCP |
| Conhecimento | Campo texto "base" | Arquivos na pasta | Busca híbrida (texto + vetor), sem chunks |
| Automações | — | Rotinas + webhooks + workflows | Rotinas (agenda em português, evento, webhook) |
| Compartilhamento | Catálogo + favoritos | `none/view/chat/manage` por agente + marketplace revisado | Público/editores por agente + papéis + marketplace |
| Aprovação | Proposta de agente → admin aprova | Proposta de skill/agente no marketplace → admin | Aprovação por ação (`always/risky/never`) |
| Métricas | Acessos/mês, horas economizadas estimadas | Uso por agente | Custo por agente/usuário, orçamento mensal |
| Licença | Nossa | **PolyForm Noncommercial (não podemos usar código)** | **AGPL-3.0 (código contamina o projeto)** |

**Conclusão**: o DougBot é o modelo de arquitetura mais próximo do que queremos (web, Postgres, multiusuário, loop próprio). O OpenBot contribui com ideias de produto (criação por prompt, marketplace revisado, permissões `none/view/chat/manage`, formato de importação). Nenhum dos dois pode ser copiado.

## 3. O que a Central atual já tem e que aproveitamos

Lido em `api-central-agentes-techlab/migrations/` e `central-agentes-techlab/src/`:

- **Login Microsoft (Entra ID)** com foto do Graph. Nenhum dos dois projetos tem isso.
- **Fluxo propor → aprovar** (status `pendente | ativo | treinamento | aposentado`). É o embrião do "marketplace revisado" do OpenBot.
- **Camadas** (`camadas`: Copilot, Claude, TechLab). **Encaixe natural**: agentes que rodam dentro da nova Central podem ser só mais uma camada, convivendo com os agentes que continuam no Copilot e no Claude.
- **Diretorias** (Projeto, Gerenciamento, Comercial, Corporativa): equivalem aos "grupos/departamentos" do DougBot.
- **Métricas de valor** (`tempo_sem`, `tempo_com`, `frequencia`, `horas_mes_estimada`) e `usage_events`. Nenhum dos dois projetos mede economia de horas; isso é diferencial nosso.
- **Favoritos, personas/avatares, admin.**
- Stack já alinhada com as bibliotecas recomendadas (Node + TypeScript + Postgres + React).

## 4. Caminhos possíveis

### Caminho A: evoluir o catálogo (sem executar agentes)

A Central continua sendo vitrine e governança. Agentes vivem no Copilot Studio, Claude, etc. Acrescentamos templates, compartilhamento melhor, documentação de uso, métricas.

- Prós: rápido, barato, sem custo de LLM, sem risco de segurança novo.
- Contras: "criar" e "automatizar" continuam fora da Central; colaborador depende de licenças Copilot/Claude; sem controle de dados e custo.

### Caminho B: runtime próprio enxuto dentro da Central (recomendação preliminar)

A Central passa a **executar** agentes de uma nova camada ("TechLab"), mantendo o catálogo das outras camadas.

- Bibliotecas: **Vercel AI SDK 7** (loop de agente, independente de provedor), **MCP** (ferramentas e integrações), **pg-boss** (rotinas e fila no Postgres que já temos), **pgvector + Docling** (conhecimento), **Azure OpenAI em Brazil South** ou Anthropic (modelos), **M365 Agents SDK** depois (expor agentes no Teams).
- Prós: criar/usar/compartilhar/automatizar tudo num lugar; dados e custo sob controle; aproveita stack, login e banco atuais; só dependências MIT/Apache.
- Contras: é o maior esforço; passa a existir custo de LLM e responsabilidade de segurança (permissões, aprovações, auditoria).

### Caminho C: adotar uma plataforma pronta (LibreChat) e integrar

Subir o **LibreChat** (MIT, Node + React + MongoDB) para conversar com agentes, construir agentes e compartilhar; a Central vira a vitrine que aponta para ele.

- Prós: construtor de agentes, marketplace, grupos do Entra, MCP e aprovação de ferramentas já prontos.
- Contras: outra stack (MongoDB), outra UI, customização limitada, automações ainda em beta, dependência do rumo do projeto (comprado pela ClickHouse).

**Sugestão de ordem**: antes de decidir entre B e C, fazer um teste rápido (spike) do LibreChat por 1–2 dias para ver o quanto ele cobre. Isso calibra o tamanho do B.

## 5. Rascunho do modelo de dados (Caminho B)

Mistura do que funciona nos dois projetos com o que já existe. Nomes provisórios.

**Já existe (manter)**: `users`, `agents`, `camadas`, `favorites`, `usage_events`.

**Agente executável** (novas colunas ou tabela 1:1 com `agents`, só para camada TechLab):

| Campo | Origem da ideia |
|---|---|
| `instructions` (Markdown) | ambos |
| `model`, `backup_models` | ambos |
| `owner_user_id` | DougBot |
| `audience_mode` (`todos / pessoas / grupos / dono`) | DougBot |
| `approvals_level` (`sempre / arriscado / nunca`) | DougBot |
| `monthly_budget` | DougBot |
| `settings` JSONB (campos novos sem migração) | OpenBot |

**Novas tabelas**:

| Tabela | Para quê | Origem |
|---|---|---|
| `agent_versions` | Rascunho/publicação, histórico, voltar versão. Nenhum dos dois tem bem resolvido; casa com nosso "propor → aprovar" | nosso |
| `agent_access` (usuário ou grupo Entra → `view / chat / manage`) | Compartilhamento fino | OpenBot + DougBot |
| `connectors` (servidor MCP cadastrado pela TI) | Integrações | DougBot |
| `agent_tools` (agente → ferramentas permitidas, com classificação leitura/escrita/aprovação) | Escopos | DougBot |
| `skills`, `skill_versions`, `agent_skills` | Receitas reutilizáveis (`SKILL.md`) | ambos |
| `knowledge_sources`, `documents`, `chunks` (pgvector) | RAG com chunks (lacuna do DougBot) | nosso |
| `conversations`, `messages` | Conversas | ambos |
| `runs`, `run_steps` | Execução como máquina de estados; vira o "feed de atividade" | DougBot |
| `routines`, `routine_runs` (`UNIQUE(routine_id, scheduled_for)`) | Automações | ambos |
| `approvals` (com hash da ação, motivo, validade) | Humano no circuito | DougBot |
| `llm_usage` (tokens e custo por usuário/agente/execução) | Custo e orçamento | DougBot |
| `audit_log` (só inserção, encadeado por hash) | Auditoria | DougBot |
| `provider_credentials` (criptografia em envelope) | Chaves de API | DougBot |

**Formato de exportação/template**: um arquivo Markdown com YAML (nome, cargo, modelo, ferramentas, skills, rotinas) + instruções no corpo. Serve para catálogo de templates, importação e versionamento em Git. Ideia dos dois projetos.

## 6. Regras de segurança que vale adotar desde o início

Aprendidas nos dois projetos:

1. Um único caminho para chamar LLM (registra custo, aplica orçamento) e um único caminho para executar ferramenta (checa permissão no banco a cada chamada, valida entrada, pede aprovação, audita).
2. Agente nunca amplia permissão: herda os limites de quem criou e só pode restringir.
3. Delegação entre agentes carrega quem pediu; um agente não alcança o que a pessoa não alcança.
4. Automação age "em nome de ninguém": ações de escrita viram pedido de aprovação.
5. Ações destrutivas só por pessoa, nunca por rotina ou outro agente.
6. Texto externo (documentos, e-mails, páginas) entra no prompt marcado como dado, não como instrução.
7. Templates e exportações nunca levam segredos.

## 7. Decisões em aberto

1. **A Central vai executar agentes (B ou C) ou só catalogar (A)?** Essa decisão define todo o resto.
2. Novo projeto do zero ou evolução de `central-agentes-techlab` + `api-central-agentes-techlab`?
3. Quem cria agentes: qualquer colaborador, ou só quem tem papel de "criador" com aprovação?
4. Quais provedores de LLM a empresa aceita (Azure OpenAI, Anthropic, Google)? Há exigência de dados no Brasil?
5. Quais integrações primeiro (SharePoint/OneDrive, Outlook, Teams, sistemas internos)?
6. Canais: só web, ou também Teams desde o início?
7. Orçamento de LLM: por usuário, por agente, por diretoria?
