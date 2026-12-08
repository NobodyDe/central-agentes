# Monorepo central-agentes: plano de implementação

> **Para agentes executores:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** criar o monorepo `central-agentes` com app React em tela branca, API Nest limpa e pacote de contratos Zod compartilhado, com as dependências de cada app isoladas.

**Arquitetura:** pnpm workspaces + Turborepo, com três pacotes:
- `packages/contracts`: compilado com `tsc` para `dist/` (ESM + `.d.ts`); o Turbo o compila antes dos apps;
- `apps/api`: Nest 12 em ESM, com Express, Prisma 6 e Postgres no Docker;
- `apps/app`: Vite 8 + React 19, com Tailwind 4, shadcn, React Router e TanStack Query.

Tudo é ESM.

**Stack:** Node 24, pnpm 11.25, Turbo 2.11, TypeScript 6.0.3, Zod 4.6, NestJS 12.6, Prisma 6.19.3, PostgreSQL (Docker), Vite 8.4, React 19.3, React Router 8.5, TanStack Query 5, Tailwind 4.3, shadcn 4.24, Vitest 5.1, Biome 2.6.

**Spec:** [docs/specs/2026-12-08-monorepo-setup-design.md](../specs/2026-12-08-monorepo-setup-design.md). Leia junto com este plano.

## Restrições globais

- Raiz do projeto: `C:\Users\henrique.santos\Desktop\projects\IA_and_Agents\central-agentes`. Não tocar em `central-agentes-techlab` nem em `api-central-agentes-techlab`.
- Nomes de pacote: `@central-agentes/app`, `@central-agentes/api`, `@central-agentes/contracts`.
- Todo `package.json` tem `"private": true` e `"type": "module"`.
- `package.json` da raiz: nenhuma lib de runtime. Só `turbo`, `typescript` e `@biomejs/biome` em `devDependencies`.
- `packageManager: "pnpm@11.25.0"`. `.node-version` com `24`.
- Catalog do `pnpm-workspace.yaml`: `typescript: 6.0.3`, `zod: ^4.6.7`, `vitest: ^5.1.2`. Quem usa essas libs declara `"catalog:"`.
- Prisma: `prisma` e `@prisma/client` fixos em `6.19.3`, só em `apps/api`.
- Portas: app 5174 (`strictPort`), API 3000, Postgres 5432.
- Rotas da API sob o prefixo global `api`.
- Imports relativos na API e nos contratos levam extensão `.js` (ESM `nodenext`).
- Sem código de demo dos geradores e sem config de ferramentas descartadas: Jest, oxlint, Prettier, `@nestjs/mau`, `AGENTS.md`/`CLAUDE.md` do template.
- Build scripts de dependências: o pnpm 11 bloqueia por padrão. Se o `pnpm install` avisar de scripts ignorados, rode `pnpm approve-builds` e libere só `prisma`, `@prisma/engines` e `@prisma/client`, mais o `esbuild` se aparecer. A config gerada entra no commit da tarefa.
- Commits:
  - mensagem em português, prefixo convencional (`chore:`, `feat:`);
  - terminam com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - um commit ao fim de cada tarefa;
  - `.env` nunca entra no commit.

## Foco de revisão

1. **API sem Postgres.** `pnpm dev` com o Docker parado: a API precisa falhar com erro claro de conexão do Prisma, e o app precisa continuar servindo na 5174. Teste: passo 2.9.
2. **Banco cai com a API no ar.** `GET /api/health` precisa responder 500, não travar nem responder 200. Teste: caso 2 do `health.controller.spec.ts` e passo 2.9.
3. **Biome quebrando a injeção de dependência do Nest.** A regra `useImportType` troca `import { PrismaService }` por `import type`, e isso apaga o metadata de DI. Teste: override em `biome.json` (Tarefa 1) e passo 2.8, que roda `pnpm lint --write` e depois sobe a API.
4. **Clone limpo sem client do Prisma.** Depois de `pnpm install` do zero, o client do Prisma precisa existir, mesmo com o cache do Turbo restaurando só o `dist`. Teste: `postinstall: prisma generate` (Tarefa 2) e passo 4.2.
5. **Contratos alterados em dev.** Editar `packages/contracts/src` com `pnpm dev` rodando precisa recompilar o `dist/`, e a API precisa recarregar. Teste: passo 4.3.

---

### Tarefa 1: raiz do monorepo, git e pacote de contratos

**Arquivos (todos novos, em `central-agentes/`):**
- `.gitignore`: `node_modules`, `dist`, `.turbo`, `.env`, `*.tsbuildinfo`, `node_modules/.tmp`.
- `.node-version`, `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `biome.json`, `tsconfig.base.json`.
- `packages/contracts/package.json`, `packages/contracts/tsconfig.json`, `packages/contracts/src/health.ts`, `packages/contracts/src/index.ts`.

**Interfaces:**
- Produz: em `@central-agentes/contracts`:
  - `healthResponseSchema = z.object({ status: z.literal('ok') })`;
  - `type HealthResponse = z.infer<typeof healthResponseSchema>`.

- [ ] **Passo 1.1:** `git init` em `central-agentes/` e criação do `.gitignore`.

- [ ] **Passo 1.2: arquivos da raiz.** Valores obrigatórios:

`package.json`, scripts:
```json
{ "dev": "turbo run dev", "build": "turbo run build", "typecheck": "turbo run typecheck",
  "test": "turbo run test", "lint": "biome check ." }
```

`pnpm-workspace.yaml`:
```yaml
packages:
  - apps/*
  - packages/*
catalog:
  typescript: 6.0.3
  zod: ^4.6.7
  vitest: ^5.1.2
```

`turbo.json`, tasks:
```json
{
  "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
  "typecheck": { "dependsOn": ["^build"] },
  "test": { "dependsOn": ["^build"] },
  "dev": { "dependsOn": ["^build"], "persistent": true, "cache": false }
}
```

`biome.json`:
- `vcs.useIgnoreFile: true`;
- `formatter.indentStyle: "space"`;
- `javascript.parser.unsafeParameterDecoratorsEnabled: true`;
- lint `recommended`;
- override em `apps/api/**` com `style.useImportType: "off"` (item 3 do foco de revisão).

`tsconfig.base.json`: só `strict`, `skipLibCheck` e `forceConsistentCasingInFileNames`.

- [ ] **Passo 1.3: pacote de contratos.**
  - `package.json`:
    - `"exports": { ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" } }`;
    - `"files": ["dist"]`;
    - dependência `zod: "catalog:"`;
    - dev `typescript: "catalog:"`;
    - scripts `build: tsc`, `dev: tsc --watch --preserveWatchOutput`, `typecheck: tsc --noEmit`.
  - `tsconfig.json`: estende `../../tsconfig.base.json`, com:
    - `module`/`moduleResolution: "nodenext"`;
    - `declaration: true`;
    - `rootDir: "src"`, `outDir: "dist"`.
  - `src/health.ts` exporta o schema e o type acima.
  - `src/index.ts` faz `export * from './health.js'`.

- [ ] **Passo 1.4: verificação.**
  - Rode `pnpm install`, depois `pnpm build`, depois `pnpm lint`. Esperado: os três sem erro.
  - `packages/contracts/dist/` precisa conter `index.js`, `index.d.ts`, `health.js` e `health.d.ts`.
  - Rode `node --input-type=module -e "import { healthResponseSchema } from './packages/contracts/dist/index.js'; console.log(healthResponseSchema.parse({ status: 'ok' }))"`. Esperado: `{ status: 'ok' }`.

- [ ] **Passo 1.5: commit** de tudo, incluindo `docs/`. Mensagem: `chore: cria raiz do monorepo e pacote de contratos`.

---

### Tarefa 2: Postgres no Docker e API Nest com /api/health

**Arquivos (todos novos):**
- Raiz: `docker-compose.yml` e `.env.example` (`POSTGRES_USER=central`, `POSTGRES_PASSWORD=central`, `POSTGRES_DB=central_agentes`).
- `apps/api/`: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json`, `vitest.config.ts`, `.env.example`, `prisma/schema.prisma`.
- `apps/api/src/`: `main.ts`, `app.module.ts`, `prisma/prisma.module.ts`, `prisma/prisma.service.ts`, `health/health.module.ts`, `health/health.controller.ts`.
- Teste: `apps/api/src/health/health.controller.spec.ts`.

**Interfaces:**
- Consome: `healthResponseSchema` e `HealthResponse` de `@central-agentes/contracts`.
- Produz:
  - `PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy`: `$connect()` em `onModuleInit` e `$disconnect()` em `onModuleDestroy`. Exportado por `PrismaModule` (`@Global()`).
  - `HealthController`: `@Controller('health')`, construtor `(private readonly prisma: PrismaService)` e `@Get() check(): Promise<HealthResponse>`. Executa ``this.prisma.$queryRaw`SELECT 1` `` e retorna `{ status: 'ok' }`.

- [ ] **Passo 2.1: Docker.**
  - `docker-compose.yml`: serviço `postgres`, imagem oficial na versão estável atual, porta `5432:5432`, volume nomeado.
  - Healthcheck: `pg_isready -U $POSTGRES_USER`.
  - Credenciais vêm do `.env` da raiz.
  - Copie `.env.example` para `.env` e rode `docker compose up -d`. Esperado: `docker compose ps` mostra o serviço `healthy`.

- [ ] **Passo 2.2: configs da API.** Use o template ESM do Nest 12 (`@nestjs/schematics`, `application/files/ts-esm`) como base, sem o que a restrição global exclui.
  - `tsconfig.json` do template, estendendo a base:
    - `module`/`moduleResolution: "nodenext"`;
    - `emitDecoratorMetadata` e `experimentalDecorators` ligados;
    - `target: "ES2023"`, `outDir: "./dist"`.
  - `tsconfig.build.json` exclui `**/*.spec.ts`.
  - `.env.example`: `DATABASE_URL=postgresql://central:central@localhost:5432/central_agentes?schema=public`. A `PORT` fica fora porque o `main.ts` já tem o padrão 3000.
  - `prisma/schema.prisma`: `generator client { provider = "prisma-client-js" }`, datasource `postgresql` com `env("DATABASE_URL")` e nenhum model.
  - `vitest.config.ts`: `test.include: ['src/**/*.spec.ts']`. Sem `globals`: os testes importam de `vitest`.
  - `package.json`:
    - deps `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` (^12.6.3), `@prisma/client` (6.19.3), `@central-agentes/contracts` (`workspace:*`), `reflect-metadata`, `rxjs`;
    - dev `@nestjs/cli`, `@nestjs/schematics` (^12), `prisma` (6.19.3), `@types/express`, `@types/node`, `typescript` (`catalog:`), `vitest` (`catalog:`);
    - scripts `postinstall: prisma generate`, `build: nest build`, `dev: nest start --watch`, `start: node dist/main.js`, `typecheck: tsc --noEmit`, `test: vitest run`.
  - Copie `apps/api/.env.example` para `apps/api/.env` e rode `pnpm install`. Esperado: o client do Prisma é gerado sem erro (aviso de "no models" é aceitável).

- [ ] **Passo 2.3: escreva o teste que falha.** `src/health/health.controller.spec.ts`:

```ts
import { healthResponseSchema } from '@central-agentes/contracts';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

const controllerWith = (queryRaw: () => Promise<unknown>) =>
  new HealthController({ $queryRaw: queryRaw } as unknown as PrismaService);

describe('HealthController', () => {
  it('responde no formato do healthResponseSchema quando o banco responde', async () => {
    const body = await controllerWith(vi.fn().mockResolvedValue([{ '?column?': 1 }])).check();
    expect(healthResponseSchema.parse(body)).toEqual({ status: 'ok' });
  });

  it('rejeita quando o banco falha', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('db down'));
    await expect(controllerWith(failing).check()).rejects.toThrow('db down');
  });
});
```

- [ ] **Passo 2.4:** rode `pnpm --filter @central-agentes/api test`. Esperado: FAIL, porque `health.controller.js` não existe.

- [ ] **Passo 2.5: implemente.**
  - `PrismaService`, `PrismaModule`, `HealthController` e `HealthModule`, conforme as Interfaces acima.
  - `AppModule` importa `PrismaModule` e `HealthModule`.
  - `main.ts`:
    - `NestFactory.create(AppModule)`;
    - `app.setGlobalPrefix('api')`;
    - `app.enableShutdownHooks()`;
    - `await app.listen(process.env.PORT ?? 3000)`;
    - `await bootstrap()` no topo, como no template ESM.
  - Fallback do Prisma: se o import nomeado `import { PrismaClient } from '@prisma/client'` falhar em runtime ESM, use `import prismaClient from '@prisma/client'` com `const { PrismaClient } = prismaClient`.
  - O `StandardSchemaValidationPipe` não é registrado agora (spec 6.3).

- [ ] **Passo 2.6:** rode `pnpm --filter @central-agentes/api test`. Esperado: 2 testes passando.

- [ ] **Passo 2.7:** rode `pnpm --filter @central-agentes/api dev` e, em outro terminal, `curl -i http://localhost:3000/api/health`. Esperado: `200` com corpo `{"status":"ok"}`.

- [ ] **Passo 2.8:** rode `pnpm lint --write`, `pnpm --filter @central-agentes/api build`, depois `pnpm --filter @central-agentes/api start` (assim a pasta de trabalho é `apps/api` e o Prisma acha o `.env`) e repita o `curl`. Esperado: `200`. Isso prova que o lint não quebrou a DI (item 3 do foco).

- [ ] **Passo 2.9:** com a API no ar, rode `docker compose stop postgres` e repita o `curl`. Esperado: `500`. Depois, com o Postgres parado, suba a API de novo. Esperado: ela falha no start com erro de conexão do Prisma. Rode `docker compose start postgres` ao final.

- [ ] **Passo 2.10: commit.** Mensagem: `feat: api nest com prisma, postgres e rota /api/health`.

---

### Tarefa 3: app React em tela branca

**Arquivos (todos novos, em `apps/app/`):**
- `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`.
- `src/main.tsx`, `src/router.tsx`, `src/pages/home-page.tsx`, `src/index.css`.
- Gerados pelo shadcn: `components.json` e `src/lib/utils.ts`.

**Interfaces:**
- Produz:
  - `router` (de `createBrowserRouter`) em `src/router.tsx`, com uma rota `/` → `HomePage`;
  - `HomePage(): JSX.Element` em `src/pages/home-page.tsx`, que renderiza só um elemento vazio.

- [ ] **Passo 3.1: configs.** Copie `tsconfig.json`, `tsconfig.app.json` e `tsconfig.node.json` do template `react-ts` do `create-vite@9.4.0` e acrescente:
  - em `tsconfig.json` e `tsconfig.app.json`: `compilerOptions.paths: { "@/*": ["./src/*"] }` (o shadcn lê o alias do `tsconfig.json`);
  - em `vite.config.ts`:
    - `plugins: [react(), tailwindcss()]`;
    - `resolve: { tsconfigPaths: true }`;
    - `server: { port: 5174, strictPort: true }`;
  - em `index.html`: `lang="pt-BR"`, título `Central de Agentes`, sem favicon do Vite.

  `package.json`:
  - deps `react`, `react-dom` (^19.3.1), `react-router` (^8.5.3), `@tanstack/react-query` (^5.108.7);
  - dev `vite` (^8.4.2), `@vitejs/plugin-react`, `tailwindcss` e `@tailwindcss/vite` (^4.3.5), `@types/react`, `@types/react-dom`, `@types/node`, `typescript` (`catalog:`);
  - scripts `dev: vite`, `build: tsc -b && vite build`, `typecheck: tsc -b`, `preview: vite preview`.

- [ ] **Passo 3.2: código.**
  - `src/index.css` começa com `@import "tailwindcss";`.
  - `main.tsx` monta `<StrictMode><QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider></StrictMode>`.
  - `QueryClient` é criado uma vez, fora do render.
  - `RouterProvider` vem de `react-router/dom`.

- [ ] **Passo 3.3: shadcn.**
  - Em `apps/app`, rode `pnpm dlx shadcn@4.24.1 init -t vite --no-monorepo`.
  - Escolha o estilo `radix-nova`, a cor base `neutral`, variáveis CSS e ícones `lucide`.
  - Esperado: `components.json` com esses valores, `css: "src/index.css"`, aliases `@/components`, `@/lib/utils`, `@/components/ui`, `@/lib` e `@/hooks`.
  - Nenhum componente adicionado.

- [ ] **Passo 3.4:** rode `pnpm install`, `pnpm --filter @central-agentes/app build` e `pnpm --filter @central-agentes/app typecheck`. Esperado: sem erro.

- [ ] **Passo 3.5:** rode `pnpm --filter @central-agentes/app dev` e abra `http://localhost:5174`. Esperado: página branca e console do navegador sem erros nem avisos do React Router.

- [ ] **Passo 3.6: commit.** Mensagem: `feat: app react em tela branca com router, query, tailwind e shadcn`.

- [ ] **Passo 3.7: checagem temporária dos contratos, sem commit.** Só depois do commit do passo 3.6, para o `git checkout` ter para onde voltar.
  - Adicione `"@central-agentes/contracts": "workspace:*"` no app e rode `pnpm install`.
  - Em `home-page.tsx`, importe `healthResponseSchema` e use (por exemplo, `healthResponseSchema.parse({ status: 'ok' })` em uma constante).
  - Rode build e typecheck do app. Esperado: sem erro.
  - Depois, `git checkout -- apps/app/package.json apps/app/src/pages/home-page.tsx pnpm-lock.yaml` e `pnpm install`. Esperado: `git status` limpo.

---

### Tarefa 4: verificação do monorepo inteiro

Nada novo é criado. Só entram no commit correções que estas checagens exigirem.

- [ ] **Passo 4.1:** com o Postgres no ar, rode na raiz `pnpm build`, `pnpm typecheck`, `pnpm test` e `pnpm lint`. Esperado: os quatro sem erro.

- [ ] **Passo 4.2: clone limpo.**
  - Apague todos os `node_modules`, os `dist` e o `.turbo`.
  - Rode `pnpm install` e depois `pnpm build` duas vezes; a segunda usa o cache do Turbo.
  - Suba a API com `pnpm --filter @central-agentes/api start` e faça `curl` em `/api/health`. Esperado: `200`.

- [ ] **Passo 4.3: dev integrado.**
  - Rode `pnpm dev`. Esperado: app na 5174 e API na 3000, ambos no ar.
  - Acrescente um campo opcional qualquer em `healthResponseSchema`. Esperado: o `tsc --watch` dos contratos recompila e a API recarrega.
  - Reverta a mudança.

- [ ] **Passo 4.4: isolamento, sem commit.**
  - Acrescente `import 'react';` em `apps/api/src/main.ts` e rode `pnpm --filter @central-agentes/api typecheck`. Esperado: erro "Cannot find module 'react'".
  - Acrescente `import '@nestjs/core';` em `apps/app/src/main.tsx` e rode `pnpm --filter @central-agentes/app typecheck`. Esperado: erro equivalente.
  - Reverta as duas mudanças.

- [ ] **Passo 4.5: pacote de produção.**
  - Rode `pnpm --filter @central-agentes/api deploy --prod --legacy <pasta temporária fora do repo>`.
  - Esperado: o `node_modules` da pasta não contém `react`, `vite` nem `tailwindcss`, e contém `@central-agentes/contracts` com `dist/`.
  - Apague a pasta.
  - Se `--legacy` falhar no pnpm 11, use `turbo prune @central-agentes/api --docker` e verifique o mesmo na saída `out/`.

- [ ] **Passo 4.6:** procure sobras de demo: `App.tsx`, `App.css`, `assets/`, `app.controller`, `app.service`, `jest`, `oxlint`, `prettier` e `AGENTS.md` em `apps/`. Esperado: nenhuma.

- [ ] **Passo 4.7: commit**, se houve correção. Mensagem: `chore: ajustes da verificação do monorepo`.
