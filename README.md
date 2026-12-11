# Central de Agentes

Hub interno de agentes. Na etapa 1, cada agente fica ligado a um modelo de LLM grátis e conversa por chat de texto. É um ambiente de testes: use só dados de teste, nunca dados reais da empresa.

## Pré-requisitos

- Node 22 ou mais novo (o repositório fixa a versão 24 em `.node-version`).
- pnpm 11.
- Docker, com o Docker Compose.

## Como rodar

1. Instale as dependências:

   ```sh
   pnpm install
   ```

2. Copie `.env.example` (na raiz) para `.env`. Ele tem usuário, senha e nome do banco que o Docker Compose usa.

3. Suba o Postgres:

   ```sh
   docker compose up -d
   ```

4. Copie `apps/api/.env.example` para `apps/api/.env`. A API não sobe sem esse arquivo.

5. Preencha em `apps/api/.env` a chave de pelo menos um provedor: `OPENROUTER_API_KEY`, `GROQ_API_KEY` ou `GOOGLE_GENERATIVE_AI_API_KEY`. Cada chave é opcional; os modelos de um provedor sem chave aparecem como "(indisponível)". Para os agentes pesquisarem na web, preencha também TAVILY_API_KEY.

6. Crie as tabelas:

   ```sh
   pnpm --filter @central-agentes/api db:migrate
   ```

7. Suba a API e o app:

   ```sh
   pnpm dev
   ```

## Endereços

- App: http://localhost:5174
- API: http://127.0.0.1:3000 (rotas em `/api`, por exemplo http://127.0.0.1:3000/api/health). A API escuta só nesta máquina: `HOST` em `apps/api/.env`, padrão 127.0.0.1.

## Chaves

As chaves dos provedores ficam só em `apps/api/.env`. Esse arquivo está no `.gitignore` e nunca deve ser commitado.

No OpenRouter, os modelos `:free` podem exigir que a configuração de privacidade da conta permita os endpoints grátis. Sem isso, o OpenRouter responde 404 e o chat mostra "Este modelo não está mais disponível. Troque o modelo do agente."

- Pesquisa na web: o Tavily pode usar as consultas para melhorar o serviço. Na fase de testes, não pesquise com dados da empresa.
