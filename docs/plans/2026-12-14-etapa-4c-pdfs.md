# Etapa 4C — Leitura, criação e manipulação de PDFs no chat

**Proposta para aprovação · 14/12/2026**  
Branch local `feat/etapa-4c-pdfs`, criada a partir de `feat/etapa-4b-planilhas-xlsx` em `ed33fab`. O mesmo commit era a base de `feat/ajustes-ui-ux-visual`. Há mudanças visuais locais sem commit. Ao implementar, preservar esse trabalho e separar o que pertence a cada entrega.

## Objetivo e limites

O usuário deve conseguir perguntar sobre um PDF, conferir a página que sustenta a resposta, continuar a conversa sem reanexar o documento, gerar um relatório e reorganizar páginas em uma cópia. Seguir o [escopo de arquivos](2026-12-14-etapa-4-arquivos.md), a [continuidade da etapa A](2026-12-14-etapa-4a-diagnostico-e-contexto-csv.md) e o [processamento de binários da etapa B](2026-12-14-etapa-4b-planilhas-xlsx.md).

| Pedido | Resultado esperado |
| --- | --- |
| “Resuma as páginas 4 a 6.” | Resumo com referências às páginas físicas. Se a 5 só contiver uma imagem, informar a lacuna e não atribuir conteúdo a ela. |
| “E qual é o prazo de renovação?” | Recuperar o mesmo arquivo, buscar o termo no documento, mostrar a página e um trecho verificável. Não limitar a busca às páginas 4 a 6 sem indicação do usuário. |
| “Crie um relatório PDF com este resumo.” | Gerar um novo arquivo com título, seções, páginas numeradas e referências ao documento de origem quando aplicável. |
| “Extraia as páginas 7, 2 e 3 nessa ordem.” | Entregar um PDF de três páginas, com a ordem indicada, preservando o original. |
| “Remova a página 2.” | Produzir uma cópia com todas as demais páginas, na ordem original. Não excluir o anexo da conversa. |

A numeração começa em 1 e inclui a capa. O número impresso no rodapé pode ser diferente. A etapa C trabalha com texto extraível e páginas inteiras. OCR, interpretação de imagens, reconstrução de tabelas, edição livre de texto no layout existente, tarja para ocultar dados, preenchimento de formulários, união de vários arquivos, assinaturas e desbloqueio por senha ficam fora da primeira entrega.

## O que aproveitar dos cinco projetos

| Referência de código | Aplicação na Central |
| --- | --- |
| LibreChat — [contagem isolada](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/pdf-process.ts), [parser](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/pdf-parser.cts) e [extração](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/crud.ts) | O projeto separa a validação da contagem e usa PDF.js para obter texto. Limitar concorrência, tempo e memória, liberar o documento ao terminar e conservar o número da página durante a extração. |
| OpenMausBot — [visualizador](https://github.com/milind-soni/OpenMausBot/blob/main/src/components/file-viewers/PdfViewer.tsx) e [busca por página](https://github.com/milind-soni/OpenMausBot/blob/main/src/lib/pdf-view.ts) | A interface usa PDF.js, camada de texto e busca localizada. Começar por referências verificáveis e abertura na página. Adiar um visualizador próprio. |
| OpenClaw — [ferramenta de PDF](https://github.com/openclaw/openclaw/blob/main/src/agents/tools/pdf-tool.ts) e [extrator](https://github.com/openclaw/openclaw/blob/main/extensions/document-extract/document-extractor.runtime.ts) | Há seleção de páginas, suporte nativo conforme o provedor e extração de texto ou imagens com limites. Adotar seleção e avisos de cobertura. Manter a mesma leitura local para todos os provedores. |
| Mastra Code — [workspace](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/workspace.ts) e [acesso a binários](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/sandbox-filesystem.ts) | Restringir o conjunto de arquivos acessíveis. A ferramenta recebe uma referência da conversa, nunca um caminho ou URL livre. |
| Paperclip — [reutilização de anexos no chat](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/chat-attachment-reuse.ts) | Listar metadados e recuperar uma versão específica quando necessário. Distinguir o PDF enviado do relatório ou recorte que o agente gerou. |

Os exemplos de Mastra Code e Paperclip fundamentam o acesso aos arquivos. A estratégia de criação e edição abaixo é uma proposta para a Central. A leitura de código nas branches padrão não equivale a um teste de execução dos cinco projetos.

## Decisões de arquitetura

Manter NestJS, AI SDK, Zod, Prisma, PostgreSQL e Vitest. O [schema atual](../../apps/api/prisma/schema.prisma) já armazena bytes, vínculo da mensagem e origem do arquivo. Metadados opcionais permitem registrar páginas consultadas sem migração. Não há necessidade inicial de banco vetorial, serviço Python, navegador automatizado ou fila externa.

| Dependência candidata | Uso e critério de aprovação |
| --- | --- |
| [PDF.js via pdfjs-dist](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html#getTextContent) | Ler páginas com texto, posições e quebras. Testar o build para Node 24 e ESM em worker, inclusive no Windows e na API compilada. Conferir dependências opcionais e consumo de memória. |
| [pdf-lib](https://pdf-lib.js.org/docs/api/classes/pdfdocument#copypages) | Criar PDFs simples, desenhar texto, copiar páginas e salvar bytes. Reabrir os resultados com PDF.js para verificar a saída com um leitor independente. |
| [@pdf-lib/fontkit](https://github.com/Hopding/pdf-lib#fontkit-installation) | Adicionar somente se a prova de fontes exigir Unicode além da fonte padrão. Usar fonte local com licença de redistribuição e verificar cobertura antes de publicar. |

Antes de instalar, conferir versões, licenças, avisos e compatibilidade. Testar palavras como “São João”, “operação”, “açúcar” e “R$ 1.234,56”. Se algum caractere não puder ser escrito, informar o problema em vez de removê-lo silenciosamente.

**Organização do código.** Criar `apps/api/src/files/pdf/` com funções de inspeção/leitura e escrita. Concentrar os contratos e ferramentas de PDF em arquivos próprios. Em [file-tools.ts](../../apps/api/src/files/file-tools.ts), integrar o formato ao carregamento sob demanda, ao orçamento do turno e à publicação única. Extrair o controle comum de execução de [xlsx/run.ts](../../apps/api/src/files/xlsx/run.ts) somente para compartilhar concorrência, cancelamento e prazo. Manter parsers independentes. Evitar outro bloco extenso de operações dentro do orquestrador atual.

## C1 · Upload, validação e diagnóstico

1. Aceitar `.pdf` no [composer](../../apps/app/src/features/chat/components/chat-composer.tsx). No [serviço de arquivos](../../apps/api/src/files/files.service.ts), identificar o binário antes da validação UTF-8. Verificar nome, tamanho, estrutura, contagem, criptografia e abertura real. Extensão e MIME sozinhos não bastam.
2. Manter 5 MiB por entrada e saída, 50 MiB por conversa, um arquivo por envio e até 50 páginas por documento. Propor um limite compartilhado de dois trabalhos simultâneos e 10 segundos por trabalho como ponto de partida. Medir tempo e memória antes de ajustar. O cancelamento deve encerrar o worker e liberar recursos.
3. Aceitar PDF válido sem texto pesquisável. Recusar de forma explícita arquivo corrompido, criptografado, acima dos limites ou sem páginas válidas. Não executar scripts, buscar recursos externos, abrir anexos internos nem registrar texto ou bytes em logs. Tratar o conteúdo como dados não confiáveis.
4. Fazer apenas a inspeção necessária no upload. Na leitura, classificar páginas com texto, pouco texto, sem texto extraível e com falha. Uma página sem texto pode estar em branco ou conter somente imagens. Evitar afirmar que se trata de digitalização sem evidência.
5. Manter o download existente com nome seguro e MIME `application/pdf`. Para abrir uma referência, propor uma rota de visualização autorizada, distinta do download como anexo. Usar `#page=N` como conveniência e exibir o número da página mesmo se o navegador ignorar o fragmento. Não exibir PDFs com conteúdo ativo em visualizador embutido sem avaliação prévia.

**Aceite** — anexar PDF textual, misto e apenas digitalizado. Receber diagnóstico útil para um arquivo inválido, protegido ou com 51 páginas. Confirmar que outro usuário ou conversa não acessa o PDF.

## C2 · Perguntas, busca e contexto

- Propor uma ferramenta `readPdf` com referência, páginas ou intervalo e busca textual opcional. Aceitar “2,4-6” com validação de limites. Devolver trechos acompanhados de página física, total de páginas, páginas efetivamente examinadas, falhas e indicação de corte. A API valida a referência e gera os links.
- Reconstruir linhas com base nas posições e quebras do PDF.js. Preservar parágrafos quando possível. Em duas colunas ou tabelas, alertar sobre ordem de leitura incerta. Não tratar o texto extraído de uma tabela como fonte confiável para cálculos financeiros sem validação.
- Buscar termos localmente sem diferenciar caixa e acentos, preservando a grafia dos trechos originais. Para perguntas específicas, selecionar as páginas relevantes. Para resumo integral, distribuir a leitura entre as páginas. Se o documento não couber no orçamento, apresentar uma síntese parcial com a cobertura e oferecer aprofundamento por intervalo.
- Manter até 6 mil caracteres de conteúdo por turno, somando prévias e ferramentas. Propor no máximo 200 mil caracteres extraídos por documento na memória do worker, com corte explícito. Permitir leitura direta de páginas finais mesmo quando uma busca global for interrompida. Não declarar ausência de uma cláusula em trechos não examinados.
- Reutilizar [recentFiles e previousSource](../../apps/api/src/conversations/messages.repository.ts). Com seleção explícita, priorizá-la. Sem seleção, recuperar a fonte consultada na mesma conversa, inclusive após recarga e fora da janela de 20 mensagens. Se houver ambiguidade, perguntar. Uma saída gerada não substitui o original automaticamente. “E na página seguinte?” usa a última página referenciada. “Busque no documento todo” redefine o recorte.
- Acrescentar a [MessageMetadata](../../packages/contracts/src/chat.ts) campos opcionais para páginas, total, cobertura e avisos. Persistir somente o resumo de consulta e as referências. Não duplicar o texto extraído em cada mensagem. Exibir em [message-item](../../apps/app/src/features/chat/components/message-item.tsx) a fonte e as páginas verificadas, separadas das citações web. Vincular trechos literais apenas quando localizados no texto daquela página.
- Manter os três passos de [ChatService](../../apps/api/src/conversations/chat.service.ts). Combinar busca e leitura em uma chamada para sobrar um passo de geração quando solicitado. Preservar o resumo no último passo, excluir resultados brutos de ferramentas do histórico e impedir web e leitura de arquivo no mesmo turno. Não enviar bytes ao provedor. Perguntas independentes e “Não usar agora” não abrem o PDF.

**Aceite** — em um PDF misto de seis páginas, localizar “renovação” na 6, sinalizar que a 5 não forneceu texto e retomar a conversa após 22 mensagens. Se o PDF for somente imagem, explicar que a leitura exige OCR e manter disponíveis as operações de páginas.

## C3 · Criação de documentos

1. Criar `createPdf` com nome sugerido, título, seções, parágrafos, listas e referências opcionais. A API valida o conteúdo, cria páginas A4 e controla margens, quebra de linha pela largura da fonte, paginação e rodapé. Começar com um modelo visual simples e consistente. Não aceitar HTML, scripts ou URLs para renderização.
2. Atender pedidos do zero e relatórios baseados em respostas ou trechos de um arquivo. Quando a solicitação envolver números de CSV/XLSX, reutilizar os resultados da API. Evitar recalcular valores no texto do modelo. Se a consulta tabular encerrar o turno antecipadamente por `queryComplete`, reservar o passo de geração quando o destino solicitado for PDF.
3. Usar dados fornecidos ou consultados. Identificar omissões e fontes. Impedir que o modelo anuncie um arquivo ainda não salvo. Reabrir o PDF, verificar páginas, texto esperado e tamanho. Persistir a saída com a resposta em [llm-calls.repository.ts](../../apps/api/src/conversations/llm-calls.repository.ts), mantendo `sourceId` quando houver origem. Cancelamento ou erro não publica saída.

**Aceite** — criar um relatório de várias páginas em português, sem cortes ou sobreposição. Abrir o resultado em um leitor independente e confirmar acentos, paginação, download e reutilização. Um pedido de resumo sem exportação não produz anexo.

## C4 · Manipulação de páginas em cópia

- Criar `editPdfPages` com uma operação por chamada e lista explícita de páginas. Para extrair, preservar a ordem pedida. Para remover, calcular o complemento mantendo a ordem. Para reordenar, exigir uma permutação completa. Validar inteiros, repetições, páginas inexistentes e resultado vazio. Converter para índices de base zero apenas no adaptador de escrita.
- Copiar páginas com `pdf-lib` sem rasterizar ou reconstruir o conteúdo textual. Permitir páginas sem texto, inclusive documentos digitalizados. Preservar tamanho, orientação e rotação. Não usar a criação de relatórios para simular uma edição.
- Restringir a cópia a documentos simples. Detectar assinaturas, formulários, anexos internos, ações ativas, anotações ou destinos que possam perder integridade. Bloquear a edição quando a preservação for incerta e explicar a razão. Para conteúdo assinado, não apresentar uma cópia como se retivesse validade. Remover páginas não garante eliminação segura de informação sensível.
- Reabrir a saída e comparar contagem, ordem, dimensões, rotação e trechos de referência com as páginas solicitadas. Em PDFs de imagem, incluir comparação visual no teste de referência. Conferir hash do original. Se houver divergência, descartar a saída.
- Mostrar no chat um resumo como “Cópia de contrato.pdf · 3 páginas · ordem original 7, 2, 3”. O download aponta para o novo ID e o original permanece reutilizável.

**Aceite** — extrair e reordenar páginas de tamanhos distintos e remover uma página de um PDF misto. Recusar página inexistente, exclusão de todas as páginas e edição de documento assinado. Verificar que o arquivo original continua idêntico.

## Ordem e validação final

| Sequência | Testes enxutos |
| --- | --- |
| 1. Prova técnica e C1 | PDF de referência produzido fora da biblioteca, worker compilado, limites, cancelamento e proteção. |
| 2. C2 | Extração, busca com acentos, citação, página vazia, resposta parcial, continuidade e pergunta independente. |
| 3. C3 | Relatório longo, caracteres portugueses, exportação após consulta e falha de persistência. |
| 4. C4 | Ordem, remoção, integridade do original, PDF digitalizado e bloqueio de recursos incompatíveis. |
| 5. Regressão | Rodar `pnpm test`, `pnpm typecheck`, `pnpm lint` e build da API. Testar no chat com modelo simulado e depois com um provedor configurado, somente com dados fictícios. Verificar a interface e abrir as saídas em leitor independente. |

**Decisão proposta** — aprovar C1–C4 com leitura local, referências por página, criação de relatórios simples e edição em cópias. Reavaliar OCR quando houver documentos de teste e uma decisão sobre processamento local ou envio de imagens ao provedor. Nenhuma biblioteca foi instalada nesta fase de planejamento.
