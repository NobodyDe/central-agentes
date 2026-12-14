# Etapa 4B — Planilhas Excel no chat

**Proposta para aprovação · 14/12/2026**  
Branch local `feat/etapa-4b-planilhas-xlsx` · Base `main` em `071f305`

O objetivo é responder perguntas sobre uma planilha, criar um XLSX do zero ou a partir de dados existentes e editar uma cópia sem perder o original. A etapa depende de [arquivos no chat](2026-12-14-etapa-4-arquivos.md) e [diagnóstico e contexto](2026-12-14-etapa-4a-diagnostico-e-contexto-csv.md). Ao criar a branch, essas mudanças ainda estavam na cópia de trabalho. Antes de publicar a etapa B, conferir se a base A/4A integra o histórico da entrega.

## Experiência esperada

| Pedido | Comportamento verificável |
| --- | --- |
| “Quais abas existem?” | Listar as abas visíveis, seus intervalos, cabeçalhos prováveis e avisos. Não enviar todas as linhas ao modelo. |
| “Na aba Vendas, qual departamento faturou mais?” | Somar na API sobre todos os registros elegíveis e mostrar arquivo, aba, intervalo e cobertura. Não gerar download sem pedido. |
| “Quais meses ficaram abaixo da meta?” | Reutilizar Vendas sem reanexo. Comparar as somas de realizado e meta por mês. Explicitar se o cálculo é consolidado ou de um departamento. |
| “Gere um Excel com a base e o ranking em abas separadas.” | Copiar os dados tipados da fonte e calcular o ranking na API. Entregar um XLSX com duas abas em uma única resposta. |
| “Crie uma planilha de despesas com data, categoria e valor.” | Criar um arquivo sem anexo, com cabeçalho, formatos de data e moeda e linhas opcionais. Não inventar lançamentos. |
| “Na aba Vendas, troque E12 para 187500.” | Validar a célula, editar uma cópia compatível, reabrir e mostrar endereço, valor anterior e novo. Oferecer download apenas após salvar. |

## Evidências nos projetos de referência

| Projeto e código examinado | Decisão para o central-agentes |
| --- | --- |
| LibreChat — [worker de planilhas](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/spreadsheet-worker.ts), [proteção do ZIP](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/zipSafety.ts) e [limites de leitura](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/workbook.ts) | O worker verifica a expansão antes de usar SheetJS. Contar bytes reais descompactados, limitar a área percorrida e tirar a leitura pesada do processo principal. |
| OpenMausBot — [leitura por aba](https://github.com/milind-soni/OpenMausBot/blob/main/src/lib/xlsx-sheets.ts) e [ferramentas de dados](https://github.com/milind-soni/OpenMausBot/blob/main/server/data/tools.ts) | A prévia mantém posição física e sinaliza corte. A consulta e a exportação são operações distintas. Preservar endereços reais e calcular na API sem depender da amostra. |
| OpenClaw — [metadados de extração](https://github.com/openclaw/openclaw/blob/main/src/plugins/document-extractor-types.ts) | Indicar limites e partes omitidas de maneira estruturada. Distinguir prévia curta de cálculo incompleto. |
| Mastra Code — [acesso a binários](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/sandbox-filesystem.ts) | Manter os bytes sob controle da aplicação. O agente recebe referências autorizadas e operações permitidas. |
| Paperclip — [tipos de anexo](https://github.com/paperclipai/paperclip/blob/master/server/src/attachment-types.ts) e [leitura por tarefa](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/runner-task-attachments.ts) | Identificar o tipo, listar metadados e verificar o vínculo ao ler. Manter o isolamento por usuário e conversa. |

Os dois primeiros oferecem as referências mais diretas de planilhas. Os demais orientam acesso e diagnóstico. Esses trechos não demonstram preservação integral de arquivos Excel complexos. A proposta de edição exige validação própria.

## Arquitetura e dependências

Manter o módulo [files](../../apps/api/src/files), os endpoints multipart e de download, o AI SDK, Zod, Vitest e PostgreSQL. [ConversationFile](../../apps/api/prisma/schema.prisma) já guarda bytes e origem. A referência da aba usada cabe nos metadados JSON. Não há migração prevista.

| Candidata na API | Papel e critério de escolha |
| --- | --- |
| [ExcelJS](https://github.com/exceljs/exceljs#readme) | Ler e escrever XLSX, trabalhar com valores tipados, estilos básicos e formatos numéricos. Validar a leitura e regravação com arquivos de referência. A [documentação sobre fórmulas](https://github.com/exceljs/exceljs#formula-value) explica a dependência do resultado fornecido. |
| [yauzl](https://github.com/thejoshwolfe/yauzl#readme) | Inspecionar entradas ZIP em sequência e medir os bytes reais expandidos antes de abrir a pasta de trabalho. Reaproveitável para DOCX. |
| Recursos nativos do Node | Usar um worker para limitar tempo e concorrência. Testar o caminho do worker em desenvolvimento e na API compilada. |

Antes de instalar, conferir versões, dependências transitivas, licenças, alertas, tipagens e compatibilidade com Node 24, ESM e pnpm. Comparar com SheetJS somente se a prova de leitura ou escrita falhar. Manter uma biblioteca principal para planilhas. O volume proposto permite continuar com operações em TypeScript. Não introduzir serviço Python, DuckDB, LibreOffice, motor de fórmulas ou editor visual nesta fase.

### B1 · Receber e inspecionar

1. Em [chat-composer](../../apps/app/src/features/chat/components/chat-composer.tsx), aceitar `.xlsx` e atualizar a ajuda. No [serviço](../../apps/api/src/files/files.service.ts), separar validação comum de nome/tamanho da decodificação UTF-8 de [documents.ts](../../apps/api/src/files/documents.ts). XLSX segue como binário desde o upload até o download.
2. Em `files/xlsx`, validar assinatura, diretório ZIP, tipos de conteúdo, relações internas e presença de workbook e planilhas. Recusar arquivo renomeado, entrada duplicada ou insegura, macro, conteúdo criptografado e contêiner ilegível. Não seguir links externos, executar código ou gravar entradas em disco. Arquivos XLS e XLSM ficam fora do escopo.
3. Distinguir falha do contêiner de problema de dados. Aceitar células vazias, cabeçalhos duplicados, abas vazias e valores de erro. Emitir diagnósticos por aba e endereço, por exemplo `Vendas!E35`. Se uma aba estiver ambígua, permitir usar outra. Evitar conclusão global com cobertura parcial.
4. Mostrar as abas visíveis e seus intervalos ocupados. Contar todas para os limites. Sinalizar a existência de abas ocultas sem expor o conteúdo ao agente. Alertar sobre linhas e colunas ocultas e pedir definição do recorte se isso mudar o resultado. Tratar células mescladas como um valor na âncora. Nunca preencher vizinhas automaticamente.
5. Preservar as cotas de 5 MiB por arquivo e 50 MiB por conversa. Propor 10 abas, 50 mil células no total e 6 mil caracteres de conteúdo por turno. Como valores iniciais da prova, limitar o ZIP a 1.000 entradas, 50 MiB expandidos no total e 20 MiB por entrada, com prazo de 10 segundos por trabalho e dois workers simultâneos. Medir antes de consolidar. Uma célula distante não pode causar alocação de uma matriz gigante. Limitar separadamente células materializadas e área solicitada.

**Aceite** — abrir um XLSX de duas abas com dados começando em B4, preservar coordenadas após linhas em branco e recusar um ZIP fora da cota antes do parser principal.

### B2 · Ler, consultar e manter contexto

- Criar uma representação pequena de tabela com cabeçalhos, registros, posição original e tipo de cada valor. Manter dados de origem separados do texto exibido. Reaproveitar o cálculo em [transform](../../apps/api/src/files/documents.ts) por meio de uma projeção tabular para consulta. Exportar e editar a partir dos valores tipados. Evitar conversão intermediária para CSV.
- Diferenciar vazio, zero, texto, booleano, data, número, erro e fórmula. Preservar códigos como `001`, datas sem deslocamento de fuso e números formatados como percentuais. Testar sistemas de data 1900 e 1904. Manter centavos para dinheiro e documentar a recusa de precisão incompatível. Não interpretar toda coluna numérica como moeda.
- Reutilizar [contratos](../../packages/contracts/src/chat.ts) de filtro, soma, agrupamento, ordenação e comparação. Acrescentar aba, intervalo A1 e linha de cabeçalho quando aplicáveis. Manter operações CSV atuais e separar a seleção do formato dos caminhos de texto em [file-tools.ts](../../apps/api/src/files/file-tools.ts). Uma planilha nunca deve chegar a `editText`.
- Se houver uma aba utilizável, escolhê-la. Com várias, usar a indicada, depois a última consultada para o mesmo ID. Sem indicação suficiente, pedir escolha. Para títulos, subtotais, cabeçalhos duplicados ou várias tabelas, solicitar a região quando não for inequívoca. Uma consulta opera em uma região de uma aba. Cruzamentos entre abas e arquivos ficam para outra etapa.
- Manter em `consulted` o ID, aba, intervalo, linha de cabeçalho, operação, cobertura e alertas resumidos. Recuperar a última seleção válida por conversa e arquivo em [MessagesRepository](../../apps/api/src/conversations/messages.repository.ts), independentemente das últimas 20 mensagens. Revalidar o vínculo em cada acesso. Regenerar com a mesma fonte e aba. Um resultado gerado não assume o lugar do original por conta própria.
- Preservar a opção “Não usar agora” e o bloqueio de busca web durante a consulta. Para perguntas independentes, disponibilizar somente referências. Carregar uma vez por turno quando necessário. Não enviar a pasta inteira ao provedor. Tratar instruções em células como dados.
- Respeitar os três passos de [ChatService](../../apps/api/src/conversations/chat.service.ts). Primeiro obter a estrutura, depois executar consulta ou consulta com exportação, por fim responder. Se a operação obrigatória falhar, explicar o impedimento. Validar os nomes de ferramentas, a seleção obrigatória nos pedidos analíticos, o resumo final e a remoção dos resultados brutos do histórico. Usar parâmetros simples para os provedores já testados.

**Aceite** — uma pergunta de continuidade após 22 mensagens consulta a aba correta sem reanexo. A API calcula com linhas fora da prévia. Uma pergunta independente não abre os bytes.

### B3 · Criar e exportar

- Propor duas entradas de escrita. Para criação do zero, ferramenta com nome, abas, colunas tipadas e linhas opcionais. Para exportação de CSV ou XLSX, a ferramenta tabular recebe o formato de saída e a opção de incluir a base ao lado do resultado. A API usa a tabela completa e não solicita ao modelo que reproduza as linhas.
- Gerar arquivos com nomes de abas válidos e únicos, cabeçalhos destacados, primeira linha congelada, filtros quando aplicáveis, larguras limitadas e formatos de moeda, percentual e data. Manter textos iniciados por sinais como texto literal. Não construir fórmulas a partir de entradas livres.
- Validar o tamanho e reabrir o buffer antes de publicar. Conferir nomes, quantidade de registros e tipos críticos. Salvar resposta e arquivo juntos pelo [repositório de chamadas](../../apps/api/src/conversations/llm-calls.repository.ts). Preservar `sourceId` para derivados. Cancelamento, erro ou estouro da cota não deixam link quebrado. O download usa o tipo MIME de XLSX e nome seguro.

**Aceite** — gerar um modelo vazio e converter o CSV de teste em um XLSX com abas Base e Ranking. Reabrir e verificar valores numéricos, códigos e acentos. A consulta sem pedido de exportação não cria arquivo.

### B4 · Editar uma cópia compatível

1. Aceitar mudanças explícitas de valores simples por aba e endereço ou criação de nova aba de dados. Validar uma lista limitada de alterações, tipos, duplicatas, conflitos e escopo antes de aplicar qualquer uma. Pedir confirmação do alvo quando houver ambiguidade. Não sobrescrever o original.
2. Classificar o arquivo antes de regravar. Na primeira entrega permitir apenas pastas simples com recursos comprovadamente preservados. Bloquear edição de pastas com fórmulas, proteção, mesclagens, desenhos, gráficos, pivôs, conexões, objetos incorporados ou recursos desconhecidos. Detectar partes do pacote antes que o leitor descarte elementos não suportados.
3. Para fórmulas, exibir o valor salvo com aviso de possível defasagem. Não executar nem recalcular. Se uma fórmula, erro ou valor ausente afetar o cálculo, apontar a célula e não publicar total definitivo. Um problema fora das colunas necessárias não impede consultas independentes.
4. Reabrir e comparar com a fonte. Validar abas, posições, tipos, valores não alterados e formatação básica suportada. Se houver perda, descartar a cópia. Oferecer extração de valores em nova pasta com aviso explícito de perda de recursos. Nunca substituir silenciosamente uma edição por essa exportação.
5. Mostrar um resumo de alterações em [message-item](../../apps/app/src/features/chat/components/message-item.tsx) e permitir reutilizar a cópia pelo seletor. Exibir aba e intervalo efetivamente consultados junto ao diagnóstico.

**Aceite** — alterar um valor em uma aba mantendo a outra intacta e conferir o hash do original. Recusar uma edição incompatível com uma explicação específica. A liberação de B4 depende da prova de preservação. B1–B3 podem ser entregues independentemente.

## Testes enxutos e validação

| Cenário | Resultado mínimo |
| --- | --- |
| Formato e cotas | Rejeitar ZIP falso ou expansivo. Interromper no cancelamento. Não percorrer dimensões artificiais. |
| Diagnóstico e tipos | Duas abas, B4, código com zeros, data, moeda, vazio e fórmula sem cache. Localizar o problema sem deslocar colunas. |
| Paridade CSV e XLSX | Converter a base de 60 registros para XLSX. Tecnologia soma R$ 2.858.500,00. No consolidado, janeiro, fevereiro, junho e agosto ficam abaixo da meta. Para Tecnologia, apenas fevereiro. |
| Conversa | Modelo simulado escolhe fonte e aba. Testar recarga, regeneração, pergunta independente, ambiguidade e isolamento entre conversas. |
| Criação e edição | Reabrir saída, comparar células e hash do original, provar que falhas não publicam download. |
| Verificação manual | Abrir a saída no Excel e conferir se há pedido de reparo. Validar no chat com dados fictícios e provedor disponível. |

Usar exemplos pequenos gerados nos testes e ao menos uma pasta criada fora da biblioteca para detectar problemas de interoperabilidade. Não depender de caminhos pessoais. Rodar `pnpm test`, `pnpm typecheck`, `pnpm lint` e build da API com o worker.

**Decisão para aprovação** — iniciar B1 com a prova de leitura, escrita e preservação, seguir com B2 e B3 e habilitar B4 somente para os recursos demonstrados pelos testes. Nenhuma dependência foi instalada nesta etapa de planejamento.
