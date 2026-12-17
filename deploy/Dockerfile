# syntax=docker/dockerfile:1

# Um Dockerfile, duas imagens (targets): "api" e "app".
# As duas saem do mesmo estágio "build": o monorepo é instalado e compilado uma vez só.

# ── base: Node + openssl (o Prisma lê a versão do openssl para escolher o engine certo) ──
FROM node:24-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*

# ── build: instala o workspace inteiro e compila na ordem das dependências ──
FROM base AS build
RUN npm install -g pnpm@11.25.0
WORKDIR /repo

# Só o lockfile primeiro: enquanto ele não mudar, o download das dependências vem do cache.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY . .
RUN pnpm install --frozen-lockfile --offline

# O contracts vem primeiro porque a api e o app importam o dist/ dele.
RUN pnpm --filter @central-agentes/contracts build \
 && pnpm --filter @central-agentes/api exec prisma generate \
 && pnpm --filter @central-agentes/api build \
 && pnpm --filter @central-agentes/app build

# Pasta enxuta só com a api: dist/ + prisma/ + node_modules de produção, sem devDependencies nem o app.
# --legacy: o pnpm 11 só aceita o deploy novo com inject-workspace-packages=true.
# O deploy cria um node_modules novo, então o client do Prisma precisa ser gerado de novo lá dentro.
RUN pnpm --filter @central-agentes/api deploy --legacy --prod /out/api \
 && cd /out/api && node_modules/.bin/prisma generate

# ── api ──
FROM base AS api
LABEL org.opencontainers.image.source="https://github.com/NobodyDe/central-agentes"
ENV NODE_ENV=production
WORKDIR /app
# Os arquivos ficam do root e o processo roda como "node": a api lê o próprio código, mas não consegue alterá-lo.
COPY --from=build /out/api ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

# ── app: o build do Vite servido pelo nginx, que também repassa /api para a api ──
FROM nginx:1.30-alpine AS app
LABEL org.opencontainers.image.source="https://github.com/NobodyDe/central-agentes"
COPY deploy/nginx/app.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/app/dist /usr/share/nginx/html
