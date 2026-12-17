# Deploy em Docker e CI/CD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rodar o Central de Agentes em `https://agentes.sondotecnica.com` (Docker na VM compartilhada, basic auth no nginx do host) e publicar sozinho a cada push na `main`.

**Architecture:** Um `Dockerfile` com alvos `api` e `app`; compose de produção com `migrate`, `api`, `app`; nginx do container serve o Vite e repassa `/api`; nginx do host faz HTTPS, basic auth e proxy para `127.0.0.1:<porta>`. GitHub Actions: job `ci`, depois job `deploy` (chama `deploy/deploy.ps1`: build, push no GHCR, `ssh` com `pull` e `up -d --wait`).

**Tech Stack:** Docker, docker compose, nginx, GitHub Actions, GHCR, PowerShell 7, pnpm 11.25.0, Node 24, Prisma 6.19.3, NestJS.

**Spec:** `docs/specs/2026-12-17-deploy-docker-cicd-design.md`

## Global Constraints

- VM `74.249.177.107`, usuário SSH `root` (chave `~/.ssh/deploy_agentes_key` no PC do Henrique), pasta `/opt/central-agentes`, projeto compose `central-agentes-prod`. Docker 29.5.3 e Compose v5.1.4 **já instalados**; porta `127.0.0.1:2021` livre.
- A VM já serve `agentes.sondotecnica.com` com um site antigo (estático em `/var/www/central-agentes/app/v1/dist`, certificado certbot válido) e `api-agentes.sondotecnica.com` (proxy para `localhost:3333`, parado). O Henrique mandou **substituir** o site `agentes`: guardar backup do `.conf` em `/root/backup-nginx-agentes/`, não apagar `/var/www/central-agentes`, não pedir certificado novo (já existe) e não mexer em `api-agentes`. O front chama a API em `https://agentes.sondotecnica.com/api` (mesmo origin).
- Imagens `ghcr.io/nobodyde/central-agentes-api` e `ghcr.io/nobodyde/central-agentes-app`, tags `latest` e SHA do commit; o compose usa `${TAG:-latest}`.
- `DATABASE_URL` de produção: `postgresql://<usuario>:<senha-codificada>@<servidor>.postgres.database.azure.com:5432/<banco>?schema=central_agentes&sslmode=require&connection_limit=5`. Só em `deploy/.env` (ignorado pelo git) e no `.env` da VM.
- `.env` de dev (`apps/api/.env`) não muda e continua em `localhost:5432`.
- Container da API: `HOST=0.0.0.0`, `PORT=3000`. A porta do `app` publica só em `127.0.0.1`.
- `mem_limit` inicial: `api` 768m, `app` 64m. Logs `json-file` com `max-size: 10m`, `max-file: 3`.
- Healthcheck da `api`: `GET http://localhost:3000/api/health`.
- `client_max_body_size 6m` nos dois nginx (upload máximo é 5 MiB). `proxy_buffering off` em `/api/` nos dois nginx (streaming do chat).
- Nenhum segredo no git, nem dentro de imagem. Nenhuma migration existente é editada.
- Nada na VM é alterado sem o Henrique mandar. Todo passo na VM está marcado **[VM]**.

## Review Focus

1. API sobe sem arquivo `.env` no container (hoje `process.loadEnvFile()` lança erro). Teste: Task 2.
2. Resposta do chat chega aos poucos, sem buffer em nenhum dos dois nginx. Teste: Task 3.
3. Upload de 5 MiB atravessa os dois nginx sem `413`. Teste: Task 3.
4. F5 em rota interna da SPA devolve a página, não `404`. Teste: Task 3.
5. Migration que falha impede a API de subir (e o deploy falha, não fica no ar com versão quebrada). Teste: Task 3.
6. Basic auth protege `/api` também, e o healthcheck interno continua funcionando. Teste: Task 6.

---

## Seus passos (Henrique)

Faça nesta ordem. Os que bloqueiam o meu trabalho vêm primeiro.

| # | Passo | Quando | Bloqueia |
|---|---|---|---|
| U1 | Responder 3 perguntas: **(a)** a porta 22 da VM aceita conexões da internet (GitHub Actions)? **(b)** autoriza eu rodar só a consulta de leitura de permissão `CREATE` no banco? **(c)** pacotes GHCR públicos (recomendo) ou privados com token? | Agora | Tasks 5 e 6 |
| U2 | Docker Desktop instalado e **aberto** no seu PC (`docker version` deve mostrar Client e Server). PowerShell 7 (`pwsh --version`). | Antes da Task 2 | Tasks 2 a 4 |
| U3 | **[VM]** Descobrir uma porta livre em 127.0.0.1 e me dizer o número: `ss -ltn | grep -E ':(2021\|2022\|2023\|8081\|8082) '` (a que não aparecer está livre). | Antes da Task 4 | Task 4 |
| U4 | ~~Instalar o Docker~~ **Não precisa**: já instalado e ativo (verificado em 2026-12-17). | — | — |
| U5 | **[VM]** Criar a senha do basic auth. Escolha o login e digite a senha só no terminal da VM: `apt-get install -y apache2-utils && htpasswd -c /etc/nginx/.htpasswd-agentes <login>` | Antes da Task 6 | Task 6 |
| U6 | **GitHub**, no repositório `NobodyDe/central-agentes`: cadastrar o conteúdo de `~/.ssh/deploy_agentes_key` (essa chave já entra como `root` na VM) no secret `VM_SSH_KEY` e a saída de `ssh-keyscan -t ed25519 74.249.177.107` no secret `VM_KNOWN_HOSTS`, **ambos como Environment secrets do ambiente `production`** (Settings → Environments, com _Deployment branches_ limitados à `main`), e não como secrets do repositório; a chave sem passphrase, e a impressão digital do keyscan conferida com `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` na VM. Você faz (ou me autoriza a rodar `gh secret set --env production`): é a chave de root da VM. | Antes da Task 5 terminar | Task 6 |
| U7 | **[VM]** U1(c) = pacotes públicos (assumido). Se virar token: criar token classic `read:packages` e rodar `docker login ghcr.io -u NobodyDe` na VM. Se for público: depois do primeiro push, em *GitHub → Packages*, mudar os dois pacotes para **Public**. | Task 6 | Task 6 |
| U8 | **GitHub**: criar a variável de repositório `DEPLOY_ENABLED=true` **só no fim**, depois do checkpoint da Task 6 passar. Enquanto ela não existir, o merge na `main` roda o CI mas não faz deploy. | Fim | nada |

Eu faço tudo o mais: branch, código, Dockerfile, compose, nginx, `deploy.ps1`, workflow, README, `deploy/.env` local (chaves de IA copiadas do `apps/api/.env`, sem imprimir) e, **com sua ordem**, os comandos na VM.

---

### Task 1: Branch isolada e documentos

**Files:**
- Create: worktree `../central-agentes-deploy` na branch `feat/deploy-docker-cicd` a partir da `main`
- Move: `docs/specs/2026-12-17-deploy-docker-cicd-design.md`, `docs/plans/2026-12-17-deploy-docker-cicd.md` (hoje não rastreados na branch atual)

**Interfaces:**
- Produces: diretório de trabalho limpo onde as Tasks 2 a 7 rodam.

- [ ] **Step 1: Criar o worktree** com `git worktree add ../central-agentes-deploy -b feat/deploy-docker-cicd main` (skill `superpowers:using-git-worktrees`). Conferir `git status` limpo nele.
- [ ] **Step 2: Copiar os dois documentos** para o mesmo caminho dentro do worktree, e `pnpm install --frozen-lockfile` nele.
- [ ] **Step 3: Verificar a linha de base:** `pnpm build` e `pnpm test` no worktree. Esperado: ambos passam. Se falhar, parar e avisar (a `main` já estaria quebrada).
- [ ] **Step 4: Commit** `docs(deploy): design e plano do deploy em Docker e CI/CD`.

### Task 2: Ajustes na API para rodar em container

**Files:**
- Modify: `apps/api/src/main.ts`
- Modify: `apps/api/package.json` (`prisma` para `dependencies`, campo `files`)
- Modify: `pnpm-lock.yaml` (via `pnpm install`)

**Interfaces:**
- Produces: API que sobe sem `.env` em disco; pacote `@central-agentes/api` com `dist` e `prisma`, e o CLI `prisma` disponível em produção.

- [ ] **Step 1: Mostrar o defeito.** Em `apps/api`, com `.env` renomeado, `node dist/main.js` (depois de `pnpm build`) deve falhar com `ENOENT` de `loadEnvFile`. Restaurar o `.env`.
- [ ] **Step 2: Em `main.ts`,** chamar `process.loadEnvFile()` só se `existsSync(".env")` (`node:fs`). Sem outras mudanças no arquivo.
- [ ] **Step 3: Em `apps/api/package.json`:** mover `"prisma": "6.19.3"` para `dependencies`; acrescentar `"files": ["dist", "prisma"]`. Rodar `pnpm install` e conferir que só o `pnpm-lock.yaml` mudou.
- [ ] **Step 4: Verificar.** Com `.env` renomeado e as variáveis passadas pelo shell (`DATABASE_URL` do Postgres de dev, `HOST=127.0.0.1`, `PORT=3999`), `node dist/main.js` sobe e `curl http://127.0.0.1:3999/api/health` responde 200. Restaurar o `.env`. Rodar `pnpm --filter @central-agentes/api test`: passa.
- [ ] **Step 5: Commit** `feat(api): sobe sem arquivo .env e prepara pacote para produção`.

### Task 3: Dockerfile, nginx do container e compose

**Files:**
- Create: `.dockerignore`, `deploy/Dockerfile`, `deploy/nginx/app.conf`, `deploy/docker-compose.yml`, `deploy/.env.example`

**Interfaces:**
- Consumes: pacote da Task 2.
- Produces: imagens `ghcr.io/nobodyde/central-agentes-api:${TAG:-latest}` e `...-app:${TAG:-latest}`; serviços `migrate`, `api`, `app` (publica `127.0.0.1:<porta>:80`, porta decidida em U3; para testar localmente, usar `127.0.0.1:2021:80` e trocar depois).

- [ ] **Step 1: `.dockerignore`** com `**/node_modules`, `**/dist`, `**/*.tsbuildinfo`, `**/.env`, `.git`, `docs`, `.turbo`.
- [ ] **Step 2: `deploy/Dockerfile`** em 4 estágios, mesma estrutura do `sondohub/deploy/Dockerfile`: `base` (`node:24-slim` + `openssl`), `build` (`pnpm@11.25.0`; `pnpm fetch` com o lockfile; `COPY . .`; `pnpm install --frozen-lockfile --offline`; build de `@central-agentes/contracts`, `prisma generate`, build de api e app; `pnpm --filter @central-agentes/api deploy --prod /out/api` e `prisma generate` lá dentro), alvo `api` (`NODE_ENV=production`, `USER node`, `CMD ["node","dist/main.js"]`) e alvo `app` (`nginx:1.30-alpine` com `app.conf` e `apps/app/dist`). Se o `pnpm deploy` do pnpm 11 exigir flag (ex.: `--legacy`), usar a que o erro indicar.
- [ ] **Step 3: `deploy/nginx/app.conf`:** `resolver 127.0.0.11 valid=10s` (DNS interno do Docker), `set $api http://api:3000`; `location /api/` com `proxy_pass $api`, `proxy_buffering off`, `proxy_http_version 1.1`, `client_max_body_size 6m`, headers `Host` e `X-Forwarded-*`; `/assets/` com cache imutável; `location /` com `try_files $uri /index.html` e `no-cache`.
- [ ] **Step 4: `deploy/docker-compose.yml`:** `name: central-agentes-prod`, anchor de log, `migrate` (imagem da api, `command: ["node_modules/.bin/prisma","migrate","deploy"]`, `env_file: .env`), `api` (`build` com `target: api`, `env_file`, `environment: {HOST: 0.0.0.0, PORT: "3000"}`, `depends_on.migrate: service_completed_successfully`, `restart: unless-stopped`, `mem_limit: 768m`, healthcheck com `node -e fetch(...)` em `/api/health`, `start_period: 30s`), `app` (`target: app`, `ports: ["127.0.0.1:2021:80"]`, `depends_on: [api]`, `restart: unless-stopped`, `mem_limit: 64m`). `image:` de cada um com `${TAG:-latest}`.
- [ ] **Step 5: `deploy/.env.example`** com `DATABASE_URL` (modelo, com `schema=central_agentes`), `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `TAVILY_API_KEY`, e comentário de que `HOST` e `PORT` vêm do compose.
- [ ] **Step 6: Build.** `docker compose -f deploy/docker-compose.yml build`. Esperado: termina sem erro, dois alvos. `docker image ls` mostra `central-agentes-api` e `central-agentes-app`.
- [ ] **Step 7: Rodar contra o Postgres de dev** (`docker compose up -d postgres` na raiz; criar `deploy/.env` local com `DATABASE_URL` apontando para `host.docker.internal:5432/central_agentes?schema=central_agentes` e chaves vazias). `docker compose -f deploy/docker-compose.yml up -d --wait`. Esperado: `migrate` Exited (0), `api` healthy, `app` Up.
- [ ] **Step 8: Verificações de comportamento**, todas contra `http://127.0.0.1:2021`:
  - `curl -s -o /dev/null -w "%{http_code}" /` = 200 e `/agentes` (rota interna da SPA) = 200 (Review Focus 4).
  - `curl -s /api/health` = 200.
  - Upload de 5 MiB: `curl -s -o /dev/null -w "%{http_code}" -F "file=@<arquivo de 5 MiB>" http://127.0.0.1:2021/api/conversations/inexistente/files` não é `413` (404 ou 400 servem) (Review Focus 3). Conferir o caminho real da rota em `apps/api/src/files/files.controller.ts`.
  - Streaming (Review Focus 2): `docker compose exec app nginx -T | grep proxy_buffering` mostra `off` em `/api/`; e `curl -N` num endpoint de chat com chave de IA real, se houver, imprime em pedaços. Sem chave, vale só a checagem da configuração.
  - Migration quebrada (Review Focus 5): subir com `DATABASE_URL` de senha errada: `migrate` sai com código diferente de 0 e `api` não sobe.
  - API sem `.env` em disco (Review Focus 1): o próprio container já prova (a imagem não tem `.env`).
  - Recriar só a API (`up -d --force-recreate api`) e dar `curl /api/health` em seguida: volta a 200 sem reiniciar o `app`.
- [ ] **Step 9: Limpar** (`docker compose down`, apagar `deploy/.env` de teste) e commit `feat(deploy): Dockerfile, compose e nginx de produção`.

### Task 4: Nginx do host e `deploy.ps1`

**Files:**
- Create: `deploy/nginx/agentes.sondotecnica.com.conf`, `deploy/deploy.ps1`
- Modify: `deploy/docker-compose.yml` (porta definitiva de U3)

**Interfaces:**
- Consumes: porta de U3.
- Produces: `./deploy/deploy.ps1 -Server root@74.249.177.107 [-Tag <sha>]` (`-Tag` omitido = `git rev-parse HEAD`; com `-Tag`, pula o build e só reaponta a VM para aquela tag já publicada, que é o rollback; sem `-Tag`, compila com `TAG=<sha>`, marca `latest`, envia as duas tags, copia o compose para `/opt/central-agentes/docker-compose.yml`, roda `TAG=<sha> docker compose pull && TAG=<sha> docker compose up -d --wait` por SSH).

- [ ] **Step 1: Trocar a porta** no compose pela de U3.
- [ ] **Step 2: Site do host.** `server_name agentes.sondotecnica.com`; `client_max_body_size 6m`; `location /` com `auth_basic "Central de Agentes"`, `auth_basic_user_file /etc/nginx/.htpasswd-agentes`, `proxy_pass http://127.0.0.1:<porta>`, `proxy_buffering off`, `proxy_http_version 1.1`, `X-Forwarded-For $remote_addr`, `X-Forwarded-Proto $scheme`, `proxy_read_timeout 3600s`. O arquivo é completo: bloco 443 (`listen 443 ssl`, `ssl_certificate` e `ssl_certificate_key` em `/etc/letsencrypt/live/agentes.sondotecnica.com/`, `include /etc/letsencrypt/options-ssl-nginx.conf`, `ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem`) e bloco 80 que redireciona para HTTPS. O certificado já existe nesta VM; em máquina nova, rodar `certbot certonly --nginx -d agentes.sondotecnica.com` antes (vai no README).
- [ ] **Step 3: `deploy.ps1`** igual ao do SondoHub (`#Requires -Version 7.3`, `$ErrorActionPreference = "Stop"`, `$PSNativeCommandUseErrorActionPreference = $true`), com `param([Parameter(Mandatory)] [string]$Server)`, `$tag = git rev-parse HEAD`, e as etapas acima. O `docker tag` de `latest` vem antes do `push`.
- [ ] **Step 4: Verificar sem tocar na VM:** `docker run --rm -v "${PWD}/deploy/nginx/agentes.sondotecnica.com.conf:/etc/nginx/conf.d/x.conf:ro" nginx:1.30-alpine nginx -t` (vai reclamar do arquivo de senha ausente: aceitável; qualquer outro erro não). `pwsh -NoProfile -Command "[scriptblock]::Create((Get-Content deploy/deploy.ps1 -Raw)) | Out-Null"` sem erro de sintaxe.
- [ ] **Step 5: Commit** `feat(deploy): nginx do host e script de deploy`.

### Task 5: Workflow do GitHub Actions e README

**Files:**
- Create: `.github/workflows/deploy.yml`, `deploy/README.md`

**Interfaces:**
- Consumes: `deploy/deploy.ps1` (Task 4); secrets `VM_SSH_KEY`, `VM_KNOWN_HOSTS`; variável `DEPLOY_ENABLED`.
- Produces: CI em todo push na `main`; deploy só quando `vars.DEPLOY_ENABLED == 'true'`.

- [ ] **Step 1: `deploy.yml`** com o mesmo esqueleto do `sondohub/.github/workflows/deploy.yml`: `on.push.branches: [main]`, `concurrency: {group: producao, cancel-in-progress: false}`. Job `ci`: `actions/checkout`, `pnpm/action-setup` (lê `packageManager`), `actions/setup-node` com `node-version: 24` e `cache: pnpm`, `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm test`. Job `deploy`: `needs: ci`, `if: ${{ vars.DEPLOY_ENABLED == 'true' }}`, `permissions: {contents: read, packages: write}`, login no GHCR com `GITHUB_TOKEN`, chave SSH e `known_hosts` pelo `env`, `touch deploy/.env`, e `./deploy/deploy.ps1 -Server root@74.249.177.107` com `shell: pwsh`. Versões das actions iguais às do SondoHub.
- [ ] **Step 2: Verificar o YAML** com `docker run --rm -v "${PWD}:/repo" -w /repo rhysd/actionlint:latest`. Esperado: sem erros. `pnpm lint` na raiz: passa (o Biome não deve reclamar de nada novo).
- [ ] **Step 3: `deploy/README.md`** em português, com: o desenho, os passos únicos da VM (os U3 a U7, com os comandos), a Parte C (deploy manual e automático), checkpoint, rollback (`./deploy/deploy.ps1` com o SHA antigo via `-Tag` se existir, ou `git checkout <sha>` e o script), comandos do dia a dia (`docker compose logs -f api`, `ps -a`, `restart`), e a seção "Pendências" do design.
- [ ] **Step 4: Commit** `feat(deploy): workflow de CI/CD e documentação`.

### Task 6: Primeiro deploy [VM] e checkpoint

Só começa depois de U1 a U7 feitos e de eu ter a **ordem explícita** do Henrique para mexer na VM.

**Files:** nenhum no repo (ajustes de `deploy/README.md` se algo mudar).

**Interfaces:**
- Consumes: Tasks 3 a 5; U3 a U7.
- Produces: produção no ar.

- [ ] **Step 1: Teste de permissão no banco** (só se U1(b) = sim), do PC: consulta de leitura `SELECT has_database_privilege('<usuario>','<banco>','CREATE')` com `psql` ou `prisma db execute`. Esperado `t`. Se `f`, parar: o Henrique decide (pedir `GRANT CREATE` ou criar o schema à mão).
- [ ] **Step 2: Preparar a VM:** `mkdir -p /opt/central-agentes`; copiar `deploy/.env` (já com a `DATABASE_URL` de produção e as chaves) com `scp`; `chmod 600`.
- [ ] **Step 3: Substituir o site `agentes` no host.** Copiar `/etc/nginx/sites-available/agentes.sondotecnica.com` para `/root/backup-nginx-agentes/`. Trocar o conteúdo pelo `.conf` do repo (já completo, com 443 e o certificado existente). `nginx -t && systemctl reload nginx`. Se o `nginx -t` falhar, restaurar o backup e não recarregar. Não pedir certificado novo e não tocar em `api-agentes`.
- [ ] **Step 4: Primeiro deploy manual** do PC, com `.\deploy\deploy.ps1 -Server root@74.249.177.107` a partir da branch `main` limpa (depois do merge). Se U1(c) for público, mudar os dois pacotes para públicos assim que existirem e repetir o `pull`.
- [ ] **Step 5: Checkpoint**, todos devem passar:
  1. Na VM, `docker compose ps -a`: `api` healthy, `app` Up, `migrate` Exited (0).
  2. `https://agentes.sondotecnica.com` abre pedindo usuário e senha; com a senha, mostra o app.
  3. `curl -s -o /dev/null -w "%{http_code}" https://agentes.sondotecnica.com/api/health` sem credencial = `401`; com credencial = `200` (Review Focus 6).
  4. Criar um agente e conversar: a resposta chega aos poucos.
  5. No banco, o schema `central_agentes` existe com as tabelas das 4 migrations, e nenhuma tabela nova em outros schemas.
  6. `curl http://74.249.177.107:<porta>` do PC falha (porta só em 127.0.0.1).
  7. `sudo reboot`, esperar 1 minuto: o site volta sozinho.
  8. Os outros sites da VM continuam respondendo como antes.
- [ ] **Step 6: Ligar o automático (U8).** Criar `DEPLOY_ENABLED=true`. Fazer um commit trivial na `main` (por PR) e confirmar que o workflow roda `ci` e `deploy` e que o site continua no ar.

### Task 7: Fechamento

- [ ] **Step 1:** `superpowers:verification-before-completion` e revisão da branch inteira (`/code-review`).
- [ ] **Step 2:** Abrir o PR de `feat/deploy-docker-cicd` para `main`, com descrição do que foi feito e os passos de VM já executados. O merge acontece **antes** do primeiro deploy manual (Task 6, Step 4 sai da `main`), com `DEPLOY_ENABLED` ainda desligado: o CI roda, o deploy não.

> Ordem real: Tasks 1 a 5, PR e merge na `main` (CI roda, deploy desligado). Task 6, Steps 1 a 5: primeiro deploy manual e checkpoint. Task 6, Step 6: liga o automático.
