# Deploy — Central de Agentes em Docker na VM (`agentes.sondotecnica.com`)

> **Objetivo:** a Central de Agentes rodando 24/7 em `https://agentes.sondotecnica.com`, atrás de senha (basic auth), numa VM que já tem outros projetos. Todo push na `main` passa pelo CI e, com o deploy ligado, vai para produção sozinho. O mesmo script (`deploy.ps1`) serve para o GitHub Actions e para o seu PC.
>
> Comandos do **PC** no PowerShell 7, a partir da raiz do repositório. Comandos da **VM** no bash, via SSH.
>
> Este repositório é **público**: nenhuma senha, token ou chave mora aqui. Eles ficam só no `.env` da VM e nos secrets do GitHub.

---

## O desenho

```
Internet ──HTTPS──▶ nginx do HOST (80/443, certbot, basic auth)
                     ├─ outros sites da VM (intocados)
                     └─ agentes.sondotecnica.com ──▶ 127.0.0.1:2021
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

- A VM **não guarda estado**: o banco é o PostgreSQL do Azure. Trocar de VM é subir a mesma receita em outro lugar.
- As imagens são compiladas (no GitHub Actions ou no seu PC), enviadas ao **GHCR** com duas tags, `latest` e o SHA do commit, e a VM só faz `pull`.
- O `migrate` roda a cada deploy, aplica as migrations que faltam e termina. A `api` só sobe se ele der certo.
- A porta `2021` só existe em `127.0.0.1`: a internet só chega pelo nginx do host, e portanto só com senha.

## Os arquivos

| Arquivo                                                                      | Para quê                                                                      |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`Dockerfile`](Dockerfile)                                                   | Um arquivo, duas imagens (`api` e `app`), do mesmo estágio de build.          |
| [`docker-compose.yml`](docker-compose.yml)                                   | Os 3 serviços: `migrate`, `api` e `app`. Vai para a VM junto com o `.env`.    |
| [`nginx/app.conf`](nginx/app.conf)                                           | O nginx de dentro do container `app` (SPA + `/api`).                          |
| [`nginx/agentes.sondotecnica.com.conf`](nginx/agentes.sondotecnica.com.conf) | O site no nginx do **host** (HTTPS, basic auth, proxy para `127.0.0.1:2021`). |
| [`.env.example`](.env.example)                                               | O modelo do `.env` de produção.                                               |
| [`deploy.ps1`](deploy.ps1)                                                   | Build, push e atualização da VM.                                              |
| [`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)         | CI em todo push na `main`; deploy quando `DEPLOY_ENABLED=true`.               |

O `docker-compose.yml` da raiz continua sendo só o Postgres de dev.

---

## Passos únicos na VM

> **A ordem importa: o site que está no ar hoje só é trocado no fim.** Siga: `.env` (passo 1) → senha (passo 2) → login no GHCR e primeiro `deploy.ps1` (o `pull` pode falhar com `denied`) → pacotes **Public** → `deploy.ps1` de novo → `curl` do health check na VM devolve `200` → **só então** backup e troca do site no nginx do host.

VM `74.249.177.107`, usuário `root`. Docker, Compose, nginx e certbot **já estão instalados**. Em máquina nova, instale-os antes (`curl -fsSL https://get.docker.com | sh`; `apt install nginx certbot python3-certbot-nginx`).

### 1. A pasta e o `.env` (obrigatório antes do primeiro deploy)

```bash
mkdir -p /opt/central-agentes
```

No PC, copie o modelo, preencha e envie:

```powershell
Copy-Item deploy/.env.example deploy/.env
# edite deploy/.env: DATABASE_URL e as chaves de IA
scp -i $HOME/.ssh/deploy_agentes_key deploy/.env root@74.249.177.107:/opt/central-agentes/.env
```

Na VM:

```bash
chmod 600 /opt/central-agentes/.env
```

A `DATABASE_URL` de produção tem este formato (a senha precisa estar **codificada**: `[uri]::EscapeDataString('<senha>')` no PowerShell):

```
postgresql://<usuario>:<senha-codificada>@<servidor>.postgres.database.azure.com:5432/<banco>?schema=central_agentes&sslmode=require&connection_limit=5
```

O usuário do banco precisa de permissão `CREATE` no banco: a primeira migration cria o schema `central_agentes`. O `deploy/.env` já é ignorado pelo git.

O `schema=central_agentes` é **obrigatório**: o serviço `migrate` se recusa a rodar sem ele (senão as tabelas iriam para o schema `public` do banco compartilhado).

O `deploy.ps1` grava no `.env` da VM a linha `TAG=<sha>` (a versão no ar). Se você reenviar o arquivo inteiro com `scp`, essa linha some: rode o `deploy.ps1` de novo.

> Para o Docker Compose, `$` dentro de um valor é uma variável. Se algum valor tiver `$`, ponha o valor entre aspas simples.

### 2. A senha do basic auth

Na VM, no terminal (a senha é digitada ali, nunca vai para o git nem para o chat):

```bash
apt-get install -y apache2-utils
htpasswd -c /etc/nginx/.htpasswd-agentes <login>
```

O `-c` **cria** o arquivo (e apaga o anterior). Para acrescentar mais uma pessoa depois, rode sem o `-c`.

---

## Secrets e variável do GitHub

No repositório `NobodyDe/central-agentes`:

1. Em _Settings → Environments_, crie o ambiente **`production`** e limite os _Deployment branches_ a **`main`**. Os dois secrets abaixo vão **nesse ambiente** (_Environment secrets_), e **não** como secret do repositório: assim um workflow empurrado em outra branch não os enxerga. O job `deploy` declara `environment: production`.
2. Em _Settings → Secrets and variables → Actions_, crie a variável do repositório.

| Nome             | Onde                            | Valor                                                                                                      |
| ---------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `VM_SSH_KEY`     | Environment secret `production` | O conteúdo da chave privada `~/.ssh/deploy_agentes_key` (ela entra como `root` na VM). **Sem passphrase.** |
| `VM_KNOWN_HOSTS` | Environment secret `production` | A saída de `ssh-keyscan -t ed25519 74.249.177.107`. Sem ele, o SSH do runner não confia na VM.             |
| `DEPLOY_ENABLED` | Variable do repositório         | `true`. Crie **só depois do primeiro deploy manual** e do checkpoint.                                      |

Antes de salvar o `VM_KNOWN_HOSTS`, confira a impressão digital: compare a saída de `ssh-keyscan -t ed25519 74.249.177.107 | ssh-keygen -lf -` (no PC) com `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` (na VM). Se a VM não tiver chave de host ed25519, use `-t rsa` nos dois lados.

Sem `DEPLOY_ENABLED`, todo push na `main` roda o CI e **não** faz deploy. Essa chave é de `root`: nunca a cole em chat, issue ou commit.

---

## Primeiro deploy

**Antes de tudo**, o `.env` e a senha (passos 1 e 2) precisam existir na VM. No PC, faça login no GHCR (o `deploy.ps1` faz `docker push`, mas não faz login). Crie um token **classic** em _GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)_, só com o escopo `write:packages`, e rode:

```powershell
docker login ghcr.io -u NobodyDe
# Password: cole o token (só no terminal, nunca em arquivo nem em chat)
```

Depois, com a `main` atualizada e limpa:

```powershell
git switch main
git pull
git status   # tem que dizer "working tree clean"
./deploy/deploy.ps1 -Server root@74.249.177.107 -Key $HOME/.ssh/deploy_agentes_key
```

O `-Key` é necessário no PC porque a chave padrão é recusada pela VM. No CI não existe `-Key`: o workflow grava a chave em `~/.ssh/id_ed25519`.

| Etapa                   | O que acontece                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| `build`                 | Compila a `api` e o `app` dentro do Docker (alguns minutos na primeira vez; depois o cache ajuda) |
| `tag` e `push`          | Envia as duas imagens ao GHCR, com a tag do commit e `latest`                                     |
| `scp`                   | Atualiza o `docker-compose.yml` da VM (o `.env` nunca é copiado)                                  |
| `ssh`                   | Grava `TAG=<sha>` no `.env` da VM (falha com mensagem clara se o `.env` não existir)              |
| `pull` e `up -d --wait` | A VM baixa as imagens, roda o `migrate`, sobe a `api`, espera o healthcheck e sobe o `app`        |
| `image prune`           | Apaga as imagens antigas **deste projeto** (pelo label), sem tocar nas de outros projetos da VM   |

Na primeira vez a VM responde `denied` no `pull`: é esperado, os pacotes ainda são privados. Siga para a próxima seção, publique-os e rode o script de novo. O script para na primeira etapa que falhar, então um build quebrado nunca vira push.

> O `deploy.ps1` compila **o que está na sua pasta**, não o que está no git. Por isso o deploy manual sai sempre da `main` limpa.

### Publicar os pacotes e conferir

#### Pacotes públicos no GHCR

A VM baixa as imagens sem login, então os pacotes precisam ser **públicos**. O push das imagens já aconteceu, mesmo que o `pull` na VM tenha dado `denied`. Em _GitHub → Packages_, abra `central-agentes-api` e `central-agentes-app`, e em _Package settings → Danger Zone_ mude cada um para **Public**. Depois, rode o `deploy.ps1` de novo.

Se preferir manter privados: crie um token classic só com `read:packages` e rode `docker login ghcr.io -u NobodyDe` na VM.

As imagens levam o `LABEL org.opencontainers.image.source` (no `Dockerfile`), que liga cada pacote ao repositório. Se um push do Actions devolver `403`, abra _Package settings → Manage Actions access_, adicione o repositório `central-agentes` com **Write**.

#### Conferir antes de mexer no site

Com os pacotes públicos e o `deploy.ps1` rodado de novo, confira, na VM, que a aplicação responde **antes** de trocar o site:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:2021/api/health   # tem que ser 200
```

#### O site no nginx do host (só depois do `200` acima)

A VM já serve um site antigo em `agentes.sondotecnica.com` (arquivos estáticos em `/var/www/central-agentes`). Ele é **substituído**, e por isso este é o **último** passo: só troque o site depois de a aplicação responder na VM. Faça o backup antes, e **não** mexa em `/var/www/central-agentes` nem no site `api-agentes.sondotecnica.com`.

```bash
mkdir -p /root/backup-nginx-agentes
cp /etc/nginx/sites-available/agentes.sondotecnica.com /root/backup-nginx-agentes/
```

No PC, envie o arquivo do repositório:

```powershell
scp -i $HOME/.ssh/deploy_agentes_key deploy/nginx/agentes.sondotecnica.com.conf root@74.249.177.107:/etc/nginx/sites-available/agentes.sondotecnica.com
```

Na VM, teste antes de recarregar:

```bash
nginx -t && systemctl reload nginx
```

Se o `nginx -t` falhar, **não** recarregue: restaure o backup (`cp /root/backup-nginx-agentes/agentes.sondotecnica.com /etc/nginx/sites-available/`) e rode `nginx -t` de novo. O `-t` testa a configuração antes do reload, e o outro site continua no ar.

Não precisa de certificado novo: o arquivo usa o Let's Encrypt que já existe. Em **máquina nova**, peça o certificado primeiro, com o DNS já apontado: `certbot certonly --nginx -d agentes.sondotecnica.com`, e crie o link em `sites-enabled/`.

Antes de confiar no streaming do chat, confira o `gzip_types` em `/etc/nginx/nginx.conf` da VM: se incluir `text/event-stream` ou `*`, a resposta do chat chega toda de uma vez.

---

## Checkpoint

| #   | Teste                                                                                | Esperado                                                                                                    |
| --- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 1   | Na VM, em `/opt/central-agentes`: `docker compose ps -a`                             | `api` **healthy**, `app` **Up**, `migrate` **Exited (0)**                                                   |
| 2   | Abrir `https://agentes.sondotecnica.com`                                             | Pede usuário e senha; com a senha, mostra o app                                                             |
| 3   | `curl -s -o /dev/null -w "%{http_code}" https://agentes.sondotecnica.com/api/health` | Sem credencial `401`; com credencial (`-u <login>`) `200`                                                   |
| 4   | Criar um agente e conversar                                                          | A resposta chega aos poucos (streaming)                                                                     |
| 5   | Conferir no banco, com um cliente SQL seu                                            | O schema `central_agentes` existe com as tabelas das migrations, e não surgiu tabela nova em outros schemas |
| 6   | `curl http://74.249.177.107:2021` (do seu PC)                                        | **Falha**: a porta só existe em `127.0.0.1`                                                                 |
| 7   | `reboot` na VM e esperar 1 minuto                                                    | O site volta sozinho, sem você rodar nada                                                                   |
| 8   | Abrir os outros sites da VM                                                          | Respondem como antes                                                                                        |

Passou tudo? Crie a variável `DEPLOY_ENABLED=true` e confirme com o próximo push na `main`.

---

## Subir uma mudança

Com `DEPLOY_ENABLED=true`, **todo push na `main` (inclusive o merge de um PR) vai para produção**: o CI roda `install`, `build`, `lint` e `test`, e só então o job `deploy` publica as imagens e atualiza a VM. Acompanhe na aba _Actions_. Um deploy por vez, na fila.

| Mudei…                                      | Como chega na VM                                                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Código da `api`, do `app` ou do `contracts` | Merge na `main`. O `up -d` recria só os containers cuja imagem mudou                                                                                                                                   |
| O `schema.prisma`                           | Gere a migration em `prisma/migrations/` com o `pnpm --filter @central-agentes/api db:migrate` no **Postgres de dev (Docker local)**. Ela vai no commit e o `migrate` aplica no Azure durante o deploy |
| O `docker-compose.yml`                      | Merge na `main`: o script copia o arquivo                                                                                                                                                              |
| O `.env` da VM                              | O deploy **não** copia o `.env`. Edite direto na VM e rode `docker compose up -d`. Se reenviar o arquivo com `scp` (passo 1), o `TAG` some: rode o `deploy.ps1` de novo                                |
| O nginx do host                             | `scp` + `nginx -t` + `reload` (seção do nginx, em "Primeiro deploy")                                                                                                                                   |

**As migrations rodam em todo deploy, sozinhas, num banco compartilhado.** Por isso:

- Crie só migrations compatíveis com a versão anterior da aplicação (a antiga ainda roda por alguns segundos, e é a que volta num rollback).
- Antes de uma migration que apague ou altere coluna, faça o backup do schema `central_agentes`.
- Nunca edite uma migration que já foi aplicada.

> **Nunca rode `pnpm --filter @central-agentes/api db:migrate` com um `.env` apontando para o banco do Azure.** O `migrate dev` foi feito para banco descartável: se achar diferença entre o banco e as migrations, oferece um reset que apaga todos os dados. No Azure, só o `migrate deploy`, que o deploy já roda.

Durante o `up -d` a `api` fica alguns segundos fora do ar (o nginx responde `502`) enquanto a nova sobe. Para esta ferramenta isso é aceitável.

---

## Rollback

Toda imagem fica no GHCR com a tag do SHA do commit. Para voltar, aponte a VM para o SHA antigo (sem compilar nada):

```powershell
./deploy/deploy.ps1 -Server root@74.249.177.107 -Key $HOME/.ssh/deploy_agentes_key -Tag <sha-antigo>
```

Use o SHA completo (o de `git log`), igual à tag publicada. O script grava esse SHA como `TAG` no `.env` da VM: um `docker compose up -d` manual depois continua no SHA do rollback. O rollback troca só a imagem e **não desfaz migration**: o `migrate` da imagem antiga roda de novo, mas as migrations já aplicadas continuam no banco. Por isso as migrations precisam ser compatíveis com a versão anterior. E, enquanto `DEPLOY_ENABLED=true`, o próximo push na `main` volta para a versão nova: corrija a `main` (um `git revert`) logo em seguida.

---

## Operação do dia a dia

Na VM, em `/opt/central-agentes`:

| Quero…                          | Comando                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Ver os logs da API ao vivo      | `docker compose logs -f api`                                                                                        |
| Ver o que o migrate fez         | `docker compose logs migrate`                                                                                       |
| Ver o estado de tudo            | `docker compose ps -a`                                                                                              |
| Reiniciar a API                 | `docker compose restart api`                                                                                        |
| Aplicar uma mudança no `.env`   | `docker compose up -d`                                                                                              |
| Ver a versão no ar              | `grep ^TAG= .env`                                                                                                   |
| Liberar disco (imagens antigas) | `docker image prune -af --filter label=org.opencontainers.image.source=https://github.com/NobodyDe/central-agentes` |

O `restart` reaproveita o container com as variáveis antigas: **não** pega um `.env` novo. Já o `up -d` recria o container quando a configuração mudou. O `TAG` do `.env` fixa a versão: o `up -d` não volta para `latest`. O `prune` leva o filtro de propósito: sem ele, o `-a` apagaria as imagens dos outros projetos da VM.

---

## Erros comuns

| Sintoma                                                                      | Causa                                                                     | Solução                                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Permission denied (publickey)` no `scp`/`ssh` do PC                         | A chave padrão é recusada pela VM                                         | Use `-Key $HOME/.ssh/deploy_agentes_key`                                                                             |
| `Permission denied (publickey)` ou `Host key verification failed` no Actions | Secret `VM_SSH_KEY` ou `VM_KNOWN_HOSTS` errado ou vazio                   | Cadastre de novo, como secret do **ambiente `production`** (seção Secrets); a chave inclui as linhas `BEGIN` e `END` |
| `denied` ou `unauthorized` no `pull`                                         | Pacotes do GHCR ainda privados                                            | Mude para Public (seção "Pacotes públicos") (ou faça o `docker login` com `read:packages`)                           |
| `no configuration file provided: not found` na VM                            | O script parou antes do `scp`, ou você não está em `/opt/central-agentes` | `ls -la /opt/central-agentes` e rode o `deploy.ps1` de novo                                                          |
| `502 Bad Gateway` no site                                                    | A `api` não subiu                                                         | `docker compose logs api`. Se for o `.env`, o erro diz qual variável falta                                           |
| `migrate` com `Exited (1)` e `P1000`                                         | Senha errada, com `@`/`#` sem codificar                                   | Recodifique com `EscapeDataString`, reenvie o `.env` e rode o `deploy.ps1` de novo                                   |
| `migrate` com `Exited (1)` e `DATABASE_URL sem schema=central_agentes`       | A URL do `.env` da VM não tem `schema=central_agentes`                    | Corrija o `.env` e rode `docker compose up -d`                                                                       |
| `migrate` com `P1001`                                                        | A VM não alcança o banco (IP fora do firewall do Azure)                   | Libere o IP público da VM no firewall do PostgreSQL                                                                  |
| `migrate` reclama de permissão (`permission denied`)                         | O usuário do banco não tem `CREATE`                                       | Peça o `GRANT CREATE` no banco, ou crie o schema `central_agentes` à mão                                             |
| `401` em tudo, até com senha                                                 | `.htpasswd-agentes` ausente ou login errado                               | Passo 2                                                                                                              |
| `413 Request Entity Too Large` no upload                                     | Faltou `client_max_body_size` no nginx do host                            | Confira o arquivo da seção do nginx                                                                                  |
| O job `deploy` não aparece no Actions                                        | `DEPLOY_ENABLED` não é `true`                                             | Crie a variável (não o secret)                                                                                       |
| `502` logo depois de um deploy que passou                                    | A `api` ainda subindo                                                     | Espere o healthcheck (`docker compose ps`)                                                                           |

---

## Pendências (de propósito)

- **Usuário de banco só da aplicação:** hoje a `DATABASE_URL` usa um usuário pessoal. Troque por um que só alcance o schema `central_agentes`.
- **Login real na aplicação:** a API não tem autenticação; a proteção é o basic auth do nginx do host. Quando houver login, o basic auth sai.
- Deploy sem queda, aprovação manual do deploy, ambiente de homologação e observabilidade ficaram fora.
