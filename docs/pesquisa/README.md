# Pesquisa: nova Central de Agentes

Data: 2026-12-08. Fase de entendimento e planejamento. Nenhum código escrito.

**Objetivo do projeto**: uma central onde colaboradores usam, criam e compartilham agentes/bots e automações. Inspirações: Grok Bot, Dots, Muse, OpenBot e DougBot.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| [01-openbot.md](01-openbot.md) | Análise do código do OpenBot: tecnologias, o que é um agente, como salva, execução, marketplace, rotinas, permissões |
| [02-dougbot.md](02-dougbot.md) | Análise do código do DougBot: mesma estrutura |
| [03-inspiracoes-e-ferramentas.md](03-inspiracoes-e-ferramentas.md) | Grok Bot, Dots e Muse; bibliotecas e plataformas (frameworks, MCP, filas, RAG, Microsoft, sandbox) |
| [04-como-replicar.md](04-como-replicar.md) | Definição de agente, comparação, o que já temos, caminhos possíveis, rascunho de modelo de dados, regras de segurança, decisões em aberto |
| [05-librechat-e-banco-de-dados.md](05-librechat-e-banco-de-dados.md) | LibreChat (MIT) como base; MongoDB vs PostgreSQL |

## Resumo

1. **Licenças impedem copiar código.** OpenBot é PolyForm Noncommercial (proibido uso comercial). DougBot é AGPL-3.0 (código copiado obriga o projeto todo a ser AGPL). Grok Bot, Dots e Muse são fechados. Levamos **conceitos e modelos de dados**, não código.
2. **OpenBot** é um app desktop que orquestra agentes de terceiros (Codex, Claude Code etc.) como subprocessos. Bom em ideias de produto: criação de agente por prompt, marketplace com revisão, permissão por agente `none/view/chat/manage`, rotinas, formato de importação.
3. **DougBot** é um servidor web com loop de agente próprio, Postgres + pgvector, multiusuário. **É a referência de arquitetura mais próxima do que queremos**: Tool Gateway e Model Gateway únicos, aprovações, orçamento, rotinas, auditoria encadeada.
4. **Agente = identidade + instruções + modelo + ferramentas + skills + conhecimento + memória + gatilhos + permissões.** Rodar um agente é sempre o mesmo loop: fila → contexto → modelo → ferramentas (com permissão/aprovação) → resposta → grava tudo.
5. **Onde agentes ficam salvos**: no OpenBot, um JSON por agente em SQLite + arquivo `AGENTS.md` com as instruções + pasta própria; no DougBot, uma linha na tabela `agents` do Postgres + tabelas ligadas (escopos, skills, rotinas, memória).
6. **A Central atual é um catálogo**: o agente é um link externo (camadas Copilot, Claude, TechLab). Já temos login Microsoft, fluxo propor → aprovar, diretorias, favoritos e métrica de horas economizadas, que nenhum dos dois projetos tem.
7. **Stack recomendada se a Central for executar agentes**: Vercel AI SDK 7 + MCP + pg-boss + pgvector/Docling, tudo sobre o Node + Postgres atual. Teams depois via Microsoft 365 Agents SDK. Todas MIT/Apache.
8. **Alternativa a medir antes**: LibreChat (MIT) já tem construtor de agentes, compartilhamento, grupos Entra e MCP. Um teste de 1–2 dias diz quanto ele cobre.
9. **Decisão central em aberto**: a nova Central executa agentes ou continua catalogando? Ver seção 7 de [04-como-replicar.md](04-como-replicar.md).

## Fontes

- Código: https://github.com/nightly-labs/openbot , https://github.com/DougBotAPP/DougBot (clonados em 2026-12-08, lidos sem executar).
- Web: links em cada documento.
