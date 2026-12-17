# Deploy em Docker e CI/CD do Central de Agentes — design

Data: 2026-12-17. Status: aguardando aprovação.

## Intenção

Hoje o Central de Agentes só roda em dev (`pnpm dev`, Postgres em Docker local). Queremos que ele rode 24/7 em `https://agentes.sondotecnica.com`, numa VM compartilhada com outros projetos, e que cada push na `main` leve o código a produção sem ninguém rodar comandos.

A VM não pode guardar estado. O banco é o PostgreSQL do Azure da Sondotécnica, e os arquivos dos agentes já ficam no banco (não há disco a preservar). Trocar de VM deve ser subir a mesma receita em outro lugar.

O modelo é o deploy do SondoHub (`sondohub/deploy` e `.github/workflows/deploy.yml`), adaptado a este monorepo.

## Metas

- Um `Dockerfile` com dois alvos (`api` e `app`) e um `docker-compose.yml` de produção com `migrate`, `api` e `app`.
- `agentes.sondotecnica.com` em HTTPS, atrás de basic auth, via nginx do host.
- Workflow do GitHub Actions: a cada push na `main`, roda o CI (install, `prisma generate`, build, lint, test) e, se passar, publica as imagens no GHCR e atualiza a VM por SSH.
- As migrations rodam sozinhas a cada deploy e criam o schema `central_agentes` no banco da Sondotécnica.
- Um `deploy.ps1` que o workflow e uma pessoa usam do mesmo jeito.

## Não metas

- Login de usuários na aplicação. A API continua sem autenticação; a proteção é o basic auth no nginx do host (decisão do Henrique).
- Usuário de banco exclusivo da aplicação. Fica o `<usuario>`.
- Aprovação manual do deploy, deploy sem queda, ambiente de homologação, observabilidade.
- Mudar o `docker-compose.yml` da raiz, que continua sendo só o Postgres de dev, e o `.env` de dev, que continua apontando para `localhost:5432`.

## Anti-metas (seria falha mesmo funcionando)

- A API alcançável da internet sem o basic auth. Isso inclui a porta do container: ela escuta só em `127.0.0.1`.
- Segredo no git ou dentro de uma imagem: `DATABASE_URL`, chaves de IA, senha do basic auth, chave SSH.
- O deploy afetar os outros projetos da VM: nginx deles, portas, memória e disco.
- Migration que apague dado sem querer. O `migrate deploy` roda sozinho em banco compartilhado, então migrations novas devem ser compatíveis com a versão anterior da aplicação.

## Restrições

- VM `74.249.177.107`, usuário SSH `ssh`. Já tem nginx, certbot, DNS de `agentes.sondotecnica.com` e IP liberado no firewall do Azure PostgreSQL. **Não tem Docker.**
- Instalar o Docker é uma mudança numa VM compartilhada. Só roda quando o Henrique mandar.
- O monorepo usa pnpm 11.25.0 (`packageManager`), Node 24 (`.node-version`), turbo, Biome, Prisma 6.19.3 e NestJS. O app (Vite) chama a API por `/api` relativo, sem variável de build.
- `apps/api/src/main.ts` chama `process.loadEnvFile()`, que lança erro se o `.env` não existir. O container recebe as variáveis pelo `env_file` e não tem esse arquivo.
- `HOST` padrão é `127.0.0.1`. No container precisa ser `0.0.0.0`.
- A API faz streaming (`pipeUIMessageStreamToResponse`): nenhum nginx da cadeia pode manter buffer das respostas de `/api`.
- Upload de arquivo vai até `MAX_FILE_BYTES` (5 MiB): o `client_max_body_size` precisa ser maior que isso.
- O `DATABASE_URL` de produção, no formato certo: `postgresql://<usuario>:<senha-codificada>@<servidor>.postgres.database.azure.com:5432/<banco>?schema=central_agentes&sslmode=require&connection_limit=5`. O Henrique colou `DATABASE_URL=` duas vezes e não pôs `schema=`. A senha apareceu no chat e fica só no `.env` da VM.
- O usuário do banco precisa de permissão `CREATE` no banco para a primeira migration criar o schema. Isso não foi testado.

## Abordagens consideradas

- **A. Espelhar o SondoHub (escolhida pelo Henrique).** Três serviços no compose; o `app` é um nginx dentro do container que serve o build do Vite e repassa `/api`; o nginx do host faz HTTPS, basic auth e proxy. A regra de `/api` fica no repo e viaja com a imagem. Custo: dois nginx em cadeia, um salto a mais.
- **B. Um container só, com o Nest servindo o estático.** Menos peças, mas exige mudar a API e o proxy do dev deixa de espelhar a produção. Descartada.
- **C. Dois containers expostos, com o nginx do host roteando `/` e `/api`.** Tira um nginx da cadeia, mas a regra de roteamento vive só na VM, fora do git, o que piora a instalação em outra máquina. Descartada.

Decisões já tomadas pelo Henrique, em ordem: basic auth no nginx do host; imagens no GHCR; todo push na `main` vai direto para produção; schema `central_agentes`; usuário `<usuario>`; abordagem A.

## Desenho

```
Internet ──HTTPS──▶ nginx do HOST (80/443, certbot, basic auth)
                     ├─ outros projetos (intocados)
                     └─ agentes.sondotecnica.com ──▶ 127.0.0.1:<porta>
                                                      │ rede interna do Docker
                                                      ▼
                                      ┌─ app: nginx ─────────────────┐
                                      │ SPA do Vite; /api ─▶ api:3000│
                                      └──────────────┬───────────────┘
                                                     ▼
                       ┌─ api (NestJS) ─┐     ┌────────────────────────┐
                       └────────────────┴────▶│ Azure PostgreSQL       │
                       ┌─ migrate ──────┐────▶│ schema central_agentes │
                       │ migrate deploy │     └────────────────────────┘
                       └────────────────┘
```

### Arquivos novos

- `deploy/Dockerfile`: estágio `build` (instala o workspace e compila `contracts`, gera o Prisma client, compila `api` e `app`), alvo `api` (saída de `pnpm --filter @central-agentes/api deploy --prod`, usuário `node`) e alvo `app` (nginx com o `dist` do Vite).
- `deploy/docker-compose.yml`: projeto `central-agentes-prod`; serviços `migrate`, `api` (healthcheck, `restart: unless-stopped`, `mem_limit`) e `app` (`127.0.0.1:<porta>:80`); log `json-file` com `max-size` e `max-file`.
- `deploy/nginx/app.conf`: nginx do container. `/api/` com `proxy_buffering off`, `client_max_body_size` acima de 5 MiB e resolver do DNS interno do Docker; `/assets/` com cache longo; fallback de SPA para `index.html`.
- `deploy/nginx/agentes.sondotecnica.com.conf`: site do nginx do host, com `auth_basic`, `proxy_buffering off`, `client_max_body_size` e o proxy para `127.0.0.1:<porta>`. O certbot acrescenta o bloco 443.
- `deploy/.env.example`: modelo do `.env` de produção, com as mesmas variáveis do `apps/api/.env.example` mais `HOST=0.0.0.0` e `PORT`. O `deploy/.env` já é ignorado pelo `.gitignore` (padrão `.env`).
- `deploy/deploy.ps1`: build, push, `scp` do compose, `ssh` com `docker compose pull && up -d --wait`.
- `.dockerignore` na raiz: `node_modules`, `dist`, `.env`, `.git`, `docs`, `*.tsbuildinfo`.
- `.github/workflows/deploy.yml`: gatilho push na `main`; `concurrency` com `cancel-in-progress: false`; job `ci`, job `deploy` com `needs: ci`, login no GHCR com `GITHUB_TOKEN` e chave SSH vinda dos secrets `VM_SSH_KEY` e `VM_KNOWN_HOSTS`.

### Mudanças no código

- `apps/api/src/main.ts`: só chamar `process.loadEnvFile()` quando o `.env` existir.
- `apps/api/src/main.ts`: `app.set("trust proxy", ...)` só se algo no código passar a depender do IP do cliente. Hoje nada depende; fica de fora.
- `apps/api/package.json`: `prisma` passa de `devDependencies` para `dependencies` (o container `migrate` roda o CLI e o `postinstall` roda `prisma generate`); campo `files` com `dist` e `prisma`.

### Passos únicos na VM (só quando o Henrique mandar)

1. Instalar o Docker (`get.docker.com`) e pôr o usuário `ssh` no grupo `docker`. Confirmar `systemctl is-enabled docker`.
2. Criar `/opt/central-agentes`, enviar o `.env` de produção (`chmod 600`) e fazer `docker login ghcr.io` com um token `read:packages`.
3. Escolher uma porta livre em `127.0.0.1` (`ss -ltnp`) e usar a mesma no compose e no nginx do host.
4. Criar a senha do basic auth com `htpasswd` (o Henrique digita a senha; ela não passa pelo chat nem pelo git).
5. Instalar o site no nginx do host, `nginx -t`, reload, `certbot --nginx -d agentes.sondotecnica.com`.
6. Criar um par de chaves SSH só para o deploy, pôr a pública em `authorized_keys` do usuário `ssh`, e cadastrar a privada em `VM_SSH_KEY` e o `known_hosts` em `VM_KNOWN_HOSTS` nos secrets do repositório.

### Verificação

- `docker build` dos dois alvos no PC antes de qualquer push: é aí que o `pnpm deploy`, o `prisma generate` e o `node_modules` de produção aparecem quebrados.
- Subir as imagens localmente contra o Postgres de dev e conferir chat com streaming, upload de arquivo e SPA com F5 em rota interna.
- Conferir que as migrations existentes não citam `public.` fixo, já que o schema de produção é outro.
- Depois do primeiro deploy: `docker compose ps -a` (`api` healthy, `app` Up, `migrate` Exited 0), site pede senha, `/api` sem senha devolve 401, chat transmite aos poucos, reboot da VM e tudo volta.

## Decisões minhas (o Henrique confere)

- Imagens com tag `latest` e tag do SHA do commit; o compose usa `${TAG:-latest}`. Rollback é trocar a tag. O SondoHub deixou isso para depois; aqui custa uma linha.
- `mem_limit` inicial de 768 MB na `api` e 64 MB no `app`, para os vizinhos da VM não serem prejudicados. Ajustar com a medição real.
- Pasta da VM `/opt/central-agentes`, projeto compose `central-agentes-prod`, imagens `ghcr.io/nobodyde/central-agentes-api` e `-app`.
- Mudanças de código mínimas (acima). O resto da API não muda.
- O healthcheck da `api` usa `GET /api/health`, que já existe (o SondoHub usava o JWKS, que aqui não existe).
- O trabalho vive numa branch nova `feat/deploy-docker-cicd`, criada a partir da `main` num worktree. A branch atual tem alterações não commitadas que não têm relação com o deploy.
- O job `deploy` só roda quando a variável do repositório `DEPLOY_ENABLED` for `true`. Assim o merge do PR que traz o workflow não dispara um deploy que falharia (VM sem Docker, sem `.env`, sem secrets). O Henrique liga a variável quando a VM estiver pronta. O job `ci` roda sempre.
- O workflow chama `deploy.ps1` com `pwsh` no runner (como o SondoHub), então a imagem é compilada no job `deploy`. Quem roda o `deploy.ps1` do próprio PC compila localmente. Os dois caminhos usam o mesmo script, então não divergem.
- O `deploy.ps1` passa `TAG=<sha>` na linha de comando do `ssh` (`TAG=<sha> docker compose pull && TAG=<sha> docker compose up -d --wait`). Rollback é rodar o deploy de novo com o SHA antigo. Reboot da VM reaproveita a configuração do container, então a versão em uso não muda.
- Migrations existentes: conferi que nenhuma cita `public.` nem usa `CREATE EXTENSION`. Nenhuma migration existente será editada; só migrations novas.

## Fica para quem constrói

- A porta de `127.0.0.1` (precisa estar livre na VM).
- Fixar versões de actions e imagens base seguindo o que o SondoHub já usa.
- Ajustar `files`/`deploy` do pnpm 11 se o `docker build` acusar.
- Texto do README de operação (`deploy/README.md`) com os passos acima e os comandos do dia a dia.

## Pendências registradas

- Trocar `<usuario>` por um usuário só da aplicação.
- Login real na aplicação, para substituir o basic auth.
- Executar o `prisma migrate deploy` com backup do schema antes de migrations que alterem ou apaguem coluna.
