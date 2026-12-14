# Arquivos no chat dos agentes

Leitura de código em 14/12/2026. Os links acompanham as branches padrão e podem mudar. A análise cobre os caminhos citados, sem executar os cinco sistemas. [Plano da etapa 4](../plans/2026-12-14-etapa-4-arquivos.md).

## Como cada projeto resolve uma parte do problema

### LibreChat

O [worker de planilhas](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/spreadsheet-worker.ts) verifica tamanho antes e depois da leitura, inspeciona o ZIP e usa SheetJS. A [conversão para texto](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/workbook.ts) limita abas, células percorridas e texto expandido. Uma planilha pequena em disco pode declarar uma área de células enorme. A [publicação de arquivos gerados](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/code/publication.ts) tem fluxo próprio de persistência e download.

**Aplicação.** Separar leitura, cálculo e publicação. Limitar tanto o trabalho do parser quanto a saída para o modelo. Um resumo textual serve para conversar, mas perde os tipos necessários para editar uma planilha.

### OpenMausBot

O [armazenamento de originais](https://github.com/milind-soni/OpenMausBot/blob/main/server/attachment-originals.ts) tem cotas e limpeza de órfãos. O [visualizador de DOCX](https://github.com/milind-soni/OpenMausBot/blob/main/src/lib/docx.worker.ts) verifica a expansão do ZIP e converte para HTML com Mammoth em worker. As [ferramentas de dados](https://github.com/milind-soni/OpenMausBot/blob/main/server/data/tools.ts) carregam CSV/XLSX em tabelas, consultam via DuckDB e exportam resultados. O modelo pode trabalhar sobre o resultado de uma consulta sem reescrever a tabela inteira.

**Aplicação.** Preservar o original e executar filtros, totais e exportações na API. Para tabelas pequenas, operações fechadas em TypeScript bastam. Reavaliar DuckDB se surgirem consultas entre tabelas ou volumes maiores.

### OpenClaw

A [camada de PDF](https://github.com/openclaw/openclaw/blob/main/src/media/pdf-extract.ts) resolve um extrator e valida o resultado. A [implementação](https://github.com/openclaw/openclaw/blob/main/extensions/document-extract/document-extractor.runtime.ts) lê por página, limita texto, marca truncamento e pode renderizar imagens de páginas com pouco texto. Renderizar uma imagem ainda deixa o reconhecimento do texto para outra etapa.

**Aplicação.** Identificar páginas com e sem texto útil, inclusive em PDFs mistos. Avisar quando o conteúdo ficar incompleto. Adiar OCR até medir a frequência dos scans.

### Mastra Code

O [workspace do agente](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/workspace.ts) configura ferramentas e caminhos permitidos. O [sistema de arquivos da sandbox](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/sandbox-filesystem.ts) delega leitura e escrita à implementação nativa quando disponível e usa base64 no transporte via shell para preservar binários. Esse código trata acesso aos bytes. Ele não demonstra edição semântica de PDF ou Excel.

**Aplicação.** Restringir os arquivos disponíveis por conversa. Como o nosso agente atua no chat, basta fornecer IDs autorizados pela API. Não há necessidade de expor diretórios, shell ou adotar Mastra.

### Paperclip

O [runtime de anexos](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/runner-task-attachments.ts) distingue listar metadados de ler conteúdo, relaciona a tarefa à empresa e ao arquivo e inclui tamanho e hash. O [serviço de documentos](https://github.com/paperclipai/paperclip/blob/master/server/src/services/documents.ts) mantém revisões de documentos vinculados às tarefas. São mecanismos diferentes. O histórico de documentos não demonstra edição de binários Office.

**Aplicação.** Um arquivo gerado ganha um ID próprio e referência à origem. O chat só oferece download após persistência bem-sucedida. Isso permite comparar versões sem implementar um editor colaborativo.

## Escolha para a Central

Para “some o faturamento por loja e gere uma planilha”, enviar ao modelo os nomes das abas, cabeçalhos e uma amostra. A API valida as colunas, agrega todas as linhas da aba selecionada, grava o XLSX e devolve contagem, totais e ID do resultado. A interface apresenta o download. Se a coluna contiver valores ambíguos, indicar as linhas e pedir correção antes de publicar o total.

Para “resuma as páginas 4 a 6”, extrair o intervalo e identificar cada página. Se a página 5 for uma imagem sem texto, indicar a lacuna explicitamente. O mesmo princípio vale para uma aba omitida ou um trecho que excedeu o limite de contexto.
