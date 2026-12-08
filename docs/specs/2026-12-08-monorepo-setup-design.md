# Design: criação do monorepo central-agentes

Data: 2026-12-08. Status: aprovado pelo Henrique em 2026-12-08.

Base: [docs/pesquisa/stack.md](../pesquisa/stack.md) e decisões tomadas com o Henrique em conversa (2026-12-08).

## 1. Intenção

Criar a base do novo projeto da Central de Agentes: um monorepo Turborepo com um front (`app`), uma API (`api`) e um pacote de contratos compartilhado. O resultado é um ponto de partida limpo: app com tela branca, API sem nenhum módulo de negócio. Arquitetura simples para crescer, sem código desnecessário.

O porquê do monorepo: front e API usam os mesmos contratos (schemas e types) de um lugar só, sem duplicar nem divergir.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**

- Monorepo com `apps/app`, `apps/api` e `packages/contracts`.
- Cada app carrega só as próprias bibliotecas. A API nunca leva libs do front, e o front nunca leva libs da API, nem em dev nem em produção.
- Contratos (schemas Zod + types inferidos) num pacote só, consumido pelos dois apps.
- Toda a stack estrutural configurada e funcionando, sem telas, rotas ou módulos de negócio.

**Não-objetivos (fora deste escopo)**

- Qualquer funcionalidade de negócio: login, agentes, telas, modelos de banco.
- Redis e BullMQ: entram quando surgir o primeiro cache ou a primeira fila.
- Zustand e React Hook Form: são instalados no primeiro uso.
- Deploy, Dockerfile dos apps e CI.
- Migrar código dos projetos `central-agentes-techlab` e `api-central-agentes-techlab`. Esses projetos não são tocados.

**Anti-objetivos (o que tornaria isto um fracasso, mesmo funcionando)**

- A API conseguir importar React (ou o front conseguir importar Nest/Prisma) sem declarar a dependência.
- Código de exemplo dos geradores (contador do Vite, `AppController`/`AppService` do Nest, CSS de demo) sobrando no projeto.
- Abstrações "para o futuro": camadas, pacotes ou configs que nada usa ainda.

## 3. Restrições

- Ambiente verificado: Windows 11, Node 24.20, pnpm 11.25, Docker 29.
- Prisma na versão 6 (decisão da stack).
- Versões estáveis verificadas no npm em 2026-12-08: Nest 12.6, Turbo 2.11, TypeScript 6.0.3, Prisma 6.19.3, Zod 4.6, Vite 8.4, React 19.3, React Router 8.5, TanStack Query 5.108, Tailwind 4.3, shadcn 4.24, Vitest 5.1, Biome 2.6.
  - O TypeScript fica na 6.0.3 porque o Nest CLI 12 usa a 6. O template do Vite já vem com a 7, mas a regra é uma versão só no monorepo.
  - A linha atual do Prisma é a 7, mas a stack fixou a 6.
- Porta 5173 está em uso pelo front techlab. Postgres 5432 e 3000 estão livres.
- O projeto fica em `central-agentes/`, pasta que já contém `docs/`.

## 4. Abordagens consideradas

A escolha de arquitetura relevante foi: como a API consome o pacote de contratos. O Nest compila com `tsc`, e o `tsc` não compila `.ts` de outro pacote.

| Abordagem | Como funciona | Troca |
|---|---|---|
| **A. Contratos compilados (escolhida)** | `packages/contracts` gera `dist/` (JS ESM + `.d.ts`) com `tsc`. Turbo compila o pacote antes dos apps. Em dev, roda `tsc --watch`. | Um passo de build a mais no pacote. O Nest fica no build padrão. |
| B. Contratos como código-fonte | Pacote exporta `src/index.ts` direto. Nest passa a usar webpack ou SWC para compilar junto. | Sem build no pacote, mas o build do Nest sai do padrão. O Prisma tem atritos conhecidos com webpack. |
| C. Alias de caminho no tsconfig | Sem pacote: `paths` apontando para a pasta. | Descartada: fura o isolamento do pnpm e altera a pasta de saída do Nest. |

**Escolha do Henrique: A**, por manter o Nest no padrão. Esse é o caminho que a documentação do Turborepo indica quando um consumidor compila com `tsc`.

**Atualização (versões verificadas):** o Nest 12 gera projetos ESM por padrão. Com a API em ESM, o monorepo inteiro é ESM. Por isso deixou de existir o risco que esta seção apontava: a API em CommonJS carregando os contratos via `require(esm)`.

Outras escolhas com alternativas, todas decididas pelo Henrique:

| Tema | Escolhido | Alternativas descartadas |
|---|---|---|
| Gerenciador de pacotes | pnpm workspaces | npm workspaces (joga tudo no `node_modules` da raiz, e a API enxerga o React); Yarn Berry (não instalado, atrito do PnP com Nest/Prisma) |
| Conteúdo dos contratos | Schemas Zod + types via `z.infer` | Só types TS (validação duplicada e sujeita a divergir) |
| Escopo da API | Nest + Prisma + Postgres | Só Nest; ou também Redis/BullMQ |
| Escopo do app | Base estrutural (abaixo) | Só React + Vite; ou toda a stack instalada |
| HTTP do Nest | Express | Fastify |
| Formato de módulo da API | ESM (padrão do Nest 12) | CommonJS |
| Validação Zod no Nest | Pipe nativo do Nest 12 (`StandardSchemaValidationPipe` + `@Body({ schema })`) | Pipe próprio (escolhido antes de sabermos do nativo); lib `nestjs-zod` |
| Lint e formatação | Biome na raiz | oxlint + Prettier; ESLint + Prettier; nenhum |
| Git | `git init` + um commit por etapa | Só `git init`; sem git |
| Testes: framework | Vitest | Jest (não lê os contratos ESM sem config extra, e o front teria outro runner) |
| Testes: escopo inicial | Só o `/api/health` (controller com Prisma falso) | Vitest sem teste; sem Vitest por agora |
| Prova app + contratos | Checagem manual temporária | Import real versionado; só declarar a dependência |

## 5. Como fica o isolamento de dependências

- Um `pnpm-workspace.yaml` e um `pnpm-lock.yaml` na raiz.
- O `package.json` da raiz tem só ferramentas do monorepo: `turbo`, `typescript` e `@biomejs/biome`. Nenhuma lib de runtime.
- Cada app e pacote tem o próprio `package.json` com as próprias dependências.
- O pnpm (modo padrão `isolated`) cria um `node_modules` por app, que só enxerga o que aquele app declarou. Importar algo não declarado dá erro.
- No disco, cada versão de lib existe uma vez só, ligada por links a partir do store do pnpm.
- **Versão única de libs compartilhadas:** `zod` e `typescript` ficam no `catalog` do `pnpm-workspace.yaml`. Front, API e contratos usam a mesma versão. Isso é obrigatório para o Zod: schemas criados com uma versão e validados com outra dão problema.
- **Produção:**
  - Front: o bundle do Vite leva só o código importado.
  - API: `pnpm exec turbo prune @central-agentes/api --docker --out-dir <pasta>` gera um monorepo reduzido, só com a API, os contratos e um lockfile podado. Dentro dele, `pnpm install --prod --frozen-lockfile` instala só as deps de produção da API.
  - Evite `pnpm deploy` no repositório de desenvolvimento. No pnpm 11 ele só funciona com `--legacy`, e o `--legacy` grava "produção" no estado do workspace. A partir daí, todo script do pnpm tenta reinstalar só as deps de produção. Se usar mesmo assim, rode `pnpm install` depois.

## 6. Estrutura

```
central-agentes/
  apps/
    app/          @central-agentes/app        React + Vite
    api/          @central-agentes/api        NestJS
  packages/
    contracts/    @central-agentes/contracts  schemas Zod + types
  docs/           (já existe)
  docker-compose.yml   só Postgres
  package.json         private, só scripts e ferramentas
  pnpm-workspace.yaml  workspaces + catalog
  turbo.json
  biome.json
  tsconfig.base.json   flags strict comuns
  .gitignore
  .node-version        24
```

### 6.1 Raiz

- Scripts da raiz delegam ao Turbo: `dev`, `build`, `typecheck`, `test`. O `lint` chama o Biome direto (`biome check .`), porque ele já roda no repositório inteiro de uma vez.
- `turbo.json`:
  - `build` depende de `^build` e gera `dist/**`.
  - `dev` é persistente e sem cache. Depende de `^build`, para que os contratos existam em `dist/` antes de os apps subirem.
  - `dev` repassa `PORT` e `DATABASE_URL` (`passThroughEnv`). Sem isso, o modo estrito de variáveis do Turbo as descarta.
  - `typecheck` e `test` dependem de `^build`.
- `vitest` entra no catalog e é dependência de dev só de quem tem teste (hoje, só a API).
- `tsconfig.base.json` guarda só flags comuns (strict etc.). Cada pacote tem o próprio `tsconfig`, porque os três precisam de módulo e resolução diferentes.
- `packageManager` fixa o pnpm 11. `.node-version` fixa o Node 24.

### 6.2 `packages/contracts`

- Dependência: só `zod`, vinda do catalog.
- Build: `tsc` gera `dist/` em ESM + `.d.ts`. O campo `exports` do `package.json` aponta para `dist`.
- Dev: `tsc --watch`.
- Conteúdo inicial: um único schema, `healthResponseSchema`, e o type `HealthResponse`. É o mínimo que prova o caminho dos contratos até a API. *(Minha proposta.)*
- Organização: um arquivo por domínio (`health.ts`), reexportado por `index.ts`. *(Minha proposta.)*

### 6.3 `apps/api` (NestJS)

- Segue o template ESM do Nest 12, sem o que é demo ou ferramenta descartada: `AppController`, `AppService`, testes de exemplo, `AGENTS.md`/`CLAUDE.md`, oxlint, Prettier e `@nestjs/mau`.
- ESM: `"type": "module"` e imports relativos com extensão `.js`.
- Express, que é o padrão do Nest.
- Prefixo global `api`: rotas ficam em `/api/...`. *(Minha proposta: o front vai separar chamadas de API por esse prefixo.)*
- Porta 3000.
- Estrutura:
  ```
  src/
    main.ts
    app.module.ts
    prisma/prisma.module.ts     módulo global
    prisma/prisma.service.ts    PrismaClient, conecta no start, desconecta no shutdown
    health/health.module.ts
    health/health.controller.ts      GET /api/health
    health/health.controller.spec.ts
  prisma/schema.prisma          datasource Postgres, nenhum model
  vitest.config.ts
  ```
- `GET /api/health` faz `SELECT 1` no banco e responde no formato do `healthResponseSchema`. *(Minha proposta: assim a rota prova também a conexão com o Postgres.)*
- A API exige o Postgres no ar para subir: o `PrismaService` conecta no start e falha se o banco não responder. Por isso `docker compose up -d` vem antes de `pnpm dev`. Se o banco cair depois, o `/api/health` responde 500 sozinho, sem código extra. *(Minha proposta.)*
- Validação: pipe nativo `StandardSchemaValidationPipe` do Nest 12, usando os schemas Zod dos contratos via `@Body({ schema })`. Ainda nenhuma rota recebe body. Por isso o pipe só é registrado globalmente no `main.ts` junto com a primeira rota que recebe body. *(Minha proposta: registrar agora seria código sem uso e sem teste.)*
- **Teste:** Vitest, um único arquivo, `health.controller.spec.ts`. Ele cria o controller direto, com um Prisma falso, e cobre dois casos:
  - banco responde: a resposta passa no `healthResponseSchema` dos contratos;
  - banco falha: o controller rejeita.

  Esse teste prova que Vitest, Nest e contratos funcionam juntos, e não usa Docker.
- Variáveis de ambiente:
  - `.env` local, fora do git, e `.env.example` versionado, só com `DATABASE_URL`.
  - `DATABASE_URL` leva `socket_timeout=10`. Assim, se o banco parar de responder sem fechar a conexão, o `/api/health` responde 500 em 10 s em vez de travar.
  - Sem `@nestjs/config`: o Prisma lê `DATABASE_URL` sozinho, e `PORT` é opcional, com padrão 3000. *(Minha proposta.)*
- Prisma v6 com o generator `prisma-client-js`. O `prisma generate` roda no `postinstall` da API, para o client existir mesmo quando o cache do Turbo pula o build.

### 6.4 `apps/app` (React + Vite)

- Gerado pelo template `react-ts` do Vite e limpo: sai o contador, o CSS de demo e os assets de exemplo.
- Porta fixa 5174.
- **Base estrutural:**
  - Tailwind 4 via `@tailwindcss/vite`.
  - `shadcn init`: `components.json`, `src/lib/utils.ts` com `cn` e as variáveis de tema no CSS. Nenhum componente instalado ainda. Os componentes ficam dentro de `apps/app`, sem pacote `ui` separado, porque só existe um front.
  - Alias `@/` apontando para `src/`. O shadcn exige esse alias.
  - React Router no modo data (`createBrowserRouter` + `RouterProvider`) com uma rota `/` que renderiza a página em branco. *(Minha proposta: é o modo atual recomendado para SPA e aceita loaders depois sem reescrever.)*
  - TanStack Query: `QueryClientProvider` em volta do router.
- Estrutura:
  ```
  src/
    main.tsx            providers (Query + Router)
    router.tsx
    pages/home-page.tsx tela branca
    lib/utils.ts        cn (shadcn)
    index.css           Tailwind + tema shadcn
  ```
- Ainda não depende de `@central-agentes/contracts`. A dependência entra de vez no primeiro uso real.
- **Checagem manual temporária, sem commit:** na montagem, adicionar a dependência e importar `healthResponseSchema` no app. Rodar `build` e `typecheck` do app: os dois precisam passar. Depois desfazer a mudança. Isso prova que o Vite e o TypeScript leem o `exports`, o `dist` ESM e os `.d.ts` do pacote.
- Sem proxy do Vite para a API por enquanto. Entra junto com a primeira chamada à API.

### 6.5 Docker

- `docker-compose.yml` na raiz com um serviço `postgres`, imagem oficial na versão estável atual.
- Volume nomeado e healthcheck.
- Porta publicada só em `127.0.0.1`: as credenciais de desenvolvimento são fracas, e o banco não fica visível na rede.
- Usuário, senha e banco de desenvolvimento ficam num `.env` da raiz, com `.env.example` versionado.

### 6.6 Git

- `git init` em `central-agentes/` no primeiro passo, com `.gitignore` cobrindo `node_modules`, `dist`, `.turbo`, `.env` e o client gerado do Prisma.
- Um commit ao fim de cada etapa do plano. Este documento entra no primeiro commit.

## 7. Critérios de pronto

1. `pnpm install` na raiz conclui sem erro.
2. `docker compose up -d` sobe o Postgres saudável.
3. `pnpm dev` sobe tudo junto:
   - o app em `http://localhost:5174` mostra tela branca, sem erro no console;
   - `http://localhost:3000/api/health` responde 200 no formato de `healthResponseSchema`, com o banco conectado.
4. `pnpm build`, `pnpm typecheck`, `pnpm test` e `pnpm lint` passam.
5. Checagens manuais, sem commit:
   - `import 'react'` em `apps/api` falha;
   - `import '@nestjs/core'` em `apps/app` falha;
   - o app lê os contratos (checagem temporária da seção 6.4).
6. Pacote de produção: a saída de `pnpm exec turbo prune @central-agentes/api --docker` contém só `apps/api` e `packages/contracts`. O lockfile podado não contém `react` nem `tailwindcss`. O `vite` aparece só como dependência de dev do `vitest`.
7. Nenhum arquivo de demo dos geradores sobrando.

## 8. Deixado para quem constrói

- Versões exatas das libs. Usar as estáveis atuais, respeitando Prisma 6 e a mesma versão de TypeScript em todo o monorepo, desde que compatível com o Nest CLI.
- Opções de `tsconfig` de cada pacote.
- Regras e formatação do Biome. Partir do padrão e ignorar `dist` e o código gerado.
- Nomes exatos dos scripts de cada pacote.
- Resolvido: o pacote de produção usa `turbo prune` (seção 5).
- Estilo do shadcn: mesmo do front techlab (`radix-nova`, cor base `neutral`, ícones `lucide`). *(Minha proposta: mantém o visual da empresa.)*
