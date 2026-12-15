# Central de Agentes

Hub interno de agentes com chat, busca na web e arquivos. É um ambiente de testes. Use só dados fictícios, nunca dados reais da empresa.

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

## Modelo do agente

No cabeçalho do chat, selecione o modelo para trocá-lo. A mudança vale para as próximas respostas em todas as conversas do agente. O histórico é mantido e pode ser enviado ao novo provedor. Os modelos gratuitos Nemotron 3.5 Lightning e Super VL usam a mesma `OPENROUTER_API_KEY`.

## Arquivos no chat

No chat, use **+ → Anexar arquivo** para enviar PDF, XLSX ou texto UTF-8 (TXT, Markdown ou CSV) de até 5 MiB. Faça perguntas seguintes na mesma conversa sem reenviar o arquivo. O agente recebe referências de até seis arquivos e consulta um por pergunta. Use **Reutilizar da conversa** para escolher a fonte ou **Não usar agora** para pular a consulta naquele envio. O histórico das respostas anteriores continua disponível.

### PDF

- Anexe um PDF de até 5 MiB e 50 páginas. A capa é a página 1. Peça “Resuma as páginas 2 a 4” ou “Procure a palavra renovação em todo o contrato”. O chat informa as páginas consultadas e permite abri-las quando o arquivo é compatível. Alguns leitores podem ignorar o número da página no link.
- Para criar um relatório, peça “Gere um relatório PDF com os resultados”. A saída usa A4, títulos, listas simples e paginação. A fonte suporta português e pode rejeitar emojis ou outros alfabetos.
- Para extrair, remover ou reordenar páginas, indique os números e a ordem. Exemplo: “Extraia as páginas 3, 1 e 2 nessa ordem”. A ferramenta cria uma cópia, mantém o original e não remove dados sensíveis de forma segura.
- A leitura usa o texto digital disponível, sem OCR ou interpretação de imagens. O processamento examina até 200 mil caracteres, com até 6 mil caracteres de conteúdo por turno. Para aprofundar, selecione um intervalo menor. Confira tabelas e colunas no original.
- Arquivos com senha não são aceitos. Assinaturas, ações, anotações, formulários e outros recursos avançados podem impedir a cópia e a visualização direta. O processamento de PDF e Excel compartilha o limite de dois trabalhos simultâneos, com prazo de 10 segundos por trabalho.

### Excel

- Para consultar, indique a aba e, se necessário, o intervalo com o cabeçalho. Por exemplo, “Na aba Vendas, some o faturamento por departamento em B4:H64”. A conversa pode retomar a aba consultada.
- Para criar, peça “Crie uma planilha Excel de despesas com data, categoria e valor em reais”. Para converter um CSV, peça “Gere um XLSX com a base e o ranking em abas separadas”.
- Para editar, indique aba, endereço e valor, como “Troque Vendas!D5 para 180”. A resposta traz uma cópia. Selecione essa cópia para continuar editando. A API reabre o arquivo antes de publicar o download.
- Limites por pasta de trabalho de 10 abas, 50 mil células e 5 MiB. O processamento aceita até dois trabalhos simultâneos com 10 segundos por trabalho. O ZIP pode ter até 1.000 entradas, 20 MiB por entrada e 50 MiB no total após descompactação.
- A consulta usa uma região de uma aba por vez. Abas ocultas ficam fora da consulta. Fórmulas não são recalculadas e seus resultados salvos podem estar desatualizados. A edição fica restrita a pastas simples, sem fórmulas, proteção, mesclagens ou recursos avançados. Não envie XLS, XLSM ou arquivos com senha.

O envio aceita inconsistências no CSV. O diagnóstico indica as linhas afetadas. Registros desalinhados ficam fora dos cálculos e impedem a exportação da tabela. Campos vazios permanecem vazios. O agente pode comparar somas por grupo, por exemplo o faturamento e a meta de cada mês, sem gerar um download. Para baixar uma cópia, peça a exportação explicitamente.

O CSV deve ter cabeçalhos únicos, vírgula ou ponto e vírgula e até 50 mil células. Para somar, use valores com até duas casas decimais e sem separador de milhar. A API processa a tabela completa e o modelo recebe uma amostra. Arquivos de texto aceitam até 100 mil linhas. A cota é de 50 MiB por conversa. Use apenas dados fictícios. Trechos vão ao provedor do modelo e a busca web fica desativada no envio com anexo.

## Endereços

- App: http://localhost:5174
- API: http://127.0.0.1:3000 (rotas em `/api`, por exemplo http://127.0.0.1:3000/api/health). A API escuta só nesta máquina: `HOST` em `apps/api/.env`, padrão 127.0.0.1.

## Chaves

As chaves dos provedores ficam só em `apps/api/.env`. Esse arquivo está no `.gitignore` e nunca deve ser commitado.

No OpenRouter, os modelos `:free` podem exigir que a configuração de privacidade da conta permita os endpoints grátis. Sem isso, o OpenRouter responde 404 e o chat mostra "Este modelo não está mais disponível. Troque o modelo do agente."

- Pesquisa na web: o Tavily pode usar as consultas para melhorar o serviço. Na fase de testes, não pesquise com dados da empresa.
