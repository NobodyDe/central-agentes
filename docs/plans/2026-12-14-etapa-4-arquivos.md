# Etapa 4 — Arquivos no chat

**Proposta para aprovação em 14/12/2026.** [Pesquisa dos cinco projetos](../pesquisa/06-arquivos-no-chat.md). Esta etapa continua restrita a dados fictícios. O serviço de usuário atual usa uma identidade compartilhada e trechos podem chegar a provedores externos.

## Resultado esperado

O usuário anexa um arquivo, faz uma pergunta e pode pedir uma transformação. O chat informa a origem dos dados e exibe o download de uma nova versão. Também pode criar arquivos do zero, sem anexo. O original permanece disponível.

| Formato | Leitura | Criação e manipulação propostas |
| --- | --- | --- |
| TXT e Markdown | Texto UTF-8 por linhas | Criar, acrescentar e substituir trecho identificado sem ambiguidade |
| CSV | UTF-8 com ou sem BOM, vírgula ou ponto e vírgula, aspas e quebras internas | Criar, filtrar, ordenar, selecionar colunas, agrupar, somar e exportar CSV ou XLSX |
| Excel XLSX | Listar abas, cabeçalhos, intervalos, valores e tipos | Mesmas operações do CSV, criar abas e alterar células simples em cópia de planilha compatível |
| PDF | Texto por página, com aviso para páginas sem texto | Criar relatório simples, extrair, remover e reordenar páginas em uma cópia |
| Word DOCX | Texto por parágrafos | Criar ou reescrever como novo documento com títulos, parágrafos, listas e tabelas simples |

**Limites de fidelidade.** Recriar um DOCX pode perder o layout original. Alteração livre de texto dentro de PDF, OCR, arquivos protegidos, DOC/XLS antigos, XLSM, macros e recálculo de fórmulas ficam fora desta entrega. Sinalizar fórmulas e resultados em cache possivelmente desatualizados. Bloquear cálculo sobre essas células e edição em cópia de pastas com fórmulas ou recursos cuja preservação não seja garantida. Oferecer exportação dos valores em tabela nova com aviso. Validar a cópia simples com arquivos de referência antes de habilitá-la.

## Arquitetura mínima

Manter React, NestJS/Express, AI SDK, Zod, Prisma, PostgreSQL e Vitest. Criar um módulo em `apps/api/src/files` com controller HTTP, serviço de arquivos, repository e funções por formato. Usar o mesmo serviço nas ferramentas do chat. Seguir [as regras de arquitetura](../../apps/api/src/architecture.spec.ts). Sem serviço Python, fila externa, banco vetorial ou execução de código do modelo.

### 1. Persistência e acesso

- Acrescentar `ConversationFile` ao [schema Prisma](../../apps/api/prisma/schema.prisma) com ID, conversa, mensagem opcional, origem opcional, nome de exibição, formato validado, tamanho, bytes e data. Mensagem nula indica upload pendente. Associar cada saída à resposta que a publicou. Usar exclusão em cascata da conversa e da mensagem, com origem anulável se removida.
- Para arquivos pequenos, guardar os bytes no PostgreSQL simplifica gravação, exclusão e recuperação. Usar seleção explícita de metadados nas listagens. O custo é aumentar o banco e os backups. Reavaliar armazenamento de objetos se o volume crescer.
- `POST /api/conversations/:id/files` recebe multipart com um arquivo e devolve ID, nome, tipo, tamanho e avisos. `GET /api/conversations/:id/files/:fileId` baixa como anexo. `DELETE` no mesmo endereço descarta um upload ainda pendente. Limpar pendentes com mais de 24 h na inicialização e em novos uploads.
- Em toda operação verificar dono da conversa e vínculo do arquivo, inclusive para ferramentas, reenvios e downloads. Retornar 404 para referência alheia. Nunca aceitar caminho, URL ou conteúdo base64 vindo do modelo como referência.

### 2. Integração com o chat

- Em [contracts](../../packages/contracts/src/chat.ts), manter o texto obrigatório e acrescentar `fileId` opcional ao pedido. Preservar mensagens antigas. No [composer](../../apps/app/src/features/chat/components/chat-composer.tsx) mostrar seleção, progresso, remoção e erro. Em [conversation-view](../../apps/app/src/features/chat/components/conversation-view.tsx) enviar apenas a referência após o upload e permitir selecionar novamente arquivos da conversa.
- No [ChatService](../../apps/api/src/conversations/chat.service.ts), validar e vincular o anexo ao salvar a pergunta em transação. Comparar também o ID do arquivo quando o ID da mensagem já existir. Na regeneração recuperar o vínculo salvo. Para reutilizar arquivos já vinculados, registrar a referência em metadados validados da nova pergunta sem transferir a posse do original. Resolver referências pelo servidor.
- Disponibilizar ao modelo um resumo limitado do arquivo selecionado, com localização e avisos. Oferecer ferramentas com schemas fechados para ler intervalo, transformar tabela e gerar documento. Validar aba, coluna, tipo, intervalo e operação antes de executar. Aceitar apenas dados e operações previstas. Para criar do zero, receber blocos ou linhas estruturados. Calcular com os dados completos na API. Dinheiro em centavos, datas explícitas e códigos com zeros iniciais como texto. Pedir esclarecimento se delimitador ou decimal for ambíguo.
- Manter os três passos atuais. Permitir leitura, transformação com exportação em uma chamada e resposta final. Adaptar `prepareStep` e [searchDigest](../../apps/api/src/web-search/search-digest.ts) para incluir resultados de arquivos quando presentes. O resumo final precisa conservar localização, contagem, truncamento, erro ou ID gerado. Hoje só considera pesquisa web. Para pedidos com arquivo, desativar a busca web nesse turno e ajustar as instruções para reduzir o risco de envio de dados a terceiros.
- Guardar a saída temporariamente em memória dentro do limite. Persistir arquivo e resposta juntos em [llm-calls.repository.ts](../../apps/api/src/conversations/llm-calls.repository.ts) apenas no sucesso. Descartar em cancelamento ou erro. Exibir o cartão de download a partir dos metadados confirmados pela API após o stream e ao recarregar. O modelo não monta links. Na regeneração, a remoção da resposta anterior também remove suas saídas. Impedir exclusão de saída reutilizada em mensagem mantida.
- O histórico de 20 mensagens continua sem os resultados brutos das ferramentas. Reconstruir a referência ativa a partir da pergunta e da seleção explícita. Não repetir anexos inteiros a cada turno. Se o modelo não chamar a ferramenta, não apresentar arquivo como gerado.

### 3. Limites iniciais para validar com exemplos

Um arquivo por envio, 5 MiB por entrada ou saída, 50 MiB por conversa, 50 páginas, 10 abas e 50 mil células no total. Limitar o trecho entregue ao modelo a 6 mil caracteres por turno, contabilizando amostras e leituras. Indicar intervalos omitidos. Rejeitar operações que exigem o arquivo completo se a leitura exceder os limites. Nunca apresentar uma soma parcial como total.

Validar extensão, assinatura e estrutura interna. Nos formatos Office limitar entradas, tamanho descompactado real e dimensões antes de materializar a tabela. Processar formatos pesados em worker Node com prazo e concorrência limitada. Interromper no cancelamento. Não resolver referências externas. Tratar texto extraído como conteúdo não confiável, sem autoridade para acionar operações. Não registrar conteúdo nos logs. Neutralizar fórmulas em campos textuais exportados e preservar negativos numéricos. Exibir aviso de envio de trechos ao provedor antes do uso.

## Bibliotecas candidatas por entrega

| Entrega | Escolha e motivo |
| --- | --- |
| A · TXT, MD, CSV | Recursos nativos para texto e multipart do Nest já instalado. [csv-parse](https://csv.js.org/parse/) e [csv-stringify](https://csv.js.org/stringify/options/escape_formulas/) para leitura e exportação com escape. |
| B · XLSX | [ExcelJS](https://github.com/exceljs/exceljs) para ler e escrever com uma API. [yauzl](https://github.com/thejoshwolfe/yauzl) para verificar ZIP de XLSX e DOCX antes do parser. |
| C · PDF | [PDF.js via pdfjs-dist](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html) para texto e [pdf-lib](https://github.com/Hopding/pdf-lib) para gerar e copiar páginas. Testar paginação e acentos em português. |
| D · DOCX | [Mammoth](https://github.com/mwilliamson/mammoth.js/blob/master/README.md) para texto puro e [docx](https://docx.js.org/api/classes/index.Packer.html) para gerar o novo documento. |

Instalar apenas as dependências da entrega em andamento na API. Conferir compatibilidade com Node 24, ESM, licenças e alertas de segurança antes de fixar versões. Nenhuma biblioteca foi instalada ou testada nesta fase.

## Ordem de execução e testes enxutos

1. **A — Fluxo completo.** Migração, upload, chat, download e tratamento de texto e CSV. Testar contrato antigo, acesso cruzado e reenvio. Com CSV fictício em português, conferir aspas, código 001, valor negativo, soma de linhas além da amostra e exportação segura.
2. **B — Excel.** Reutilizar operações tabulares. Testar duas abas, alteração de uma célula, original intacto, recusa de fórmula sem resultado confiável e limite de expansão ZIP.
3. **C — PDF.** Testar um PDF misto com página sem texto, conferir o aviso e reabrir uma cópia com páginas reordenadas.
4. **D — Word.** Reabrir o DOCX gerado e conferir títulos e texto acentuado. Confirmar aviso de perda de formatação na reconstrução.

Em A, simular o modelo no Vitest para verificar o último passo, cancelamento sem saída publicada, regeneração e busca web sem anexos. Nas demais entregas, testar apenas as novas funções. Rodar `pnpm typecheck`, `pnpm test` e `pnpm lint`. Fazer uma verificação manual de envio, recarga e download com dados fictícios e um modelo disponível.

**Decisão solicitada.** Aprovar o escopo A–D, começando por A, com armazenamento no PostgreSQL e os limites de edição indicados acima. Se preservar documentos complexos for obrigatório, validar primeiro exemplos representativos antes de escolher a biblioteca de escrita.
