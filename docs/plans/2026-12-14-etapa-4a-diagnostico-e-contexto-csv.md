# Etapa 4A — CSV com inconsistências e continuidade no chat

**Proposta para aprovação · 14/12/2026.** Preservar o arquivo original. Aceitar problemas de estrutura no envio. Manter uma referência da conversa e consultar os dados somente quando a pergunta exigir. A resposta deve distinguir leitura completa, parcial e inviável.

## O que acontece hoje

- [FilesService.upload](../../apps/api/src/files/files.service.ts) executa [decode](../../apps/api/src/files/documents.ts) antes de salvar. A primeira linha irregular cancela o envio. O mesmo leitor é chamado em [fileTools](../../apps/api/src/files/file-tools.ts). Tirar só a primeira validação deslocaria o erro para o chat.
- O PostgreSQL já guarda os bytes e o vínculo com a mensagem. [ConversationView](../../apps/app/src/features/chat/components/conversation-view.tsx) envia o ID da última mensagem. Sem esse ID, [ChatService](../../apps/api/src/conversations/chat.service.ts) não carrega o arquivo e só oferece criação entre as ferramentas de arquivos. O histórico de 20 mensagens não leva os resultados antigos das ferramentas.
- O ranking anual da captura é um derivado. Ele perdeu mês e meta. Mesmo com acesso ao original, a transformação atual soma uma coluna e filtra por igualdade. A segunda pergunta exige comparar duas colunas e, para o consolidado, somar ambas antes da comparação.

## Referências de implementação

| Projeto e código consultado | O que aproveitar |
| --- | --- |
| [Paperclip — anexos da tarefa](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/runner-task-attachments.ts) | Lista metadados e lê conteúdo em páginas separadamente. Aplicar a separação por conversa. |
| [OpenMausBot — anexos de mensagens](https://github.com/milind-soni/OpenMausBot/blob/main/server/routes/threads.ts) e [ferramentas de dados](https://github.com/milind-soni/OpenMausBot/blob/main/server/data/tools.ts) | Recupera originais e separa consultar de exportar. Para nossos limites, continuar calculando na API em TypeScript. |
| [LibreChat — planilhas](https://github.com/LibreChat-AI/LibreChat/blob/main/packages/api/src/files/documents/workbook.ts) | Limita o trabalho e a saída textual. Informar quando a inspeção for incompleta. |
| [OpenClaw — mídia recente](https://github.com/openclaw/openclaw/blob/main/src/auto-reply/reply/history-media.ts) | Seleciona imagens recentes com limites. Adaptar a ideia de contexto limitado para referências de CSV, sem expirar o anexo salvo. |
| [Mastra Code — workspace](https://github.com/mastra-ai/mastra/blob/main/mastracode/sdk/src/agents/workspace.ts) | Restringe o espaço acessível às ferramentas. Aqui a API resolve IDs do usuário e da conversa, sem aceitar caminhos livres. |

Esses trechos fundamentam as decisões de acesso e processamento. A política de erros abaixo é uma proposta para a Central. [Pesquisa anterior](../pesquisa/06-arquivos-no-chat.md).

## 1. Aceitar o envio e diagnosticar durante a conversa

1. Separar validação do upload, inspeção de CSV e execução de operações. Manter restrições de arquivo e armazenamento (nome, extensão, conteúdo textual UTF-8, 5 MiB e cota de 50 MiB). Aceitar CSV textual com valores ausentes, linhas irregulares, aspas inválidas ou cabeçalho problemático. Um CSV vazio pode ser registrado com diagnóstico de ausência de conteúdo. Não confundir uma restrição de segurança com erro de dados. Manter validação estrita para arquivos gerados pela API.
2. No primeiro pedido com anexo, inspecionar com o `csv-parse` existente. Usar leitura tolerante à largura com `relax_column_count`, `info` e `raw`. Preservar posições físicas de início e fim do registro, inclusive com linhas vazias, CRLF e campos multilinha. Comparar a largura com o cabeçalho antes de mapear nomes. Guardar os campos originais, sem preencher nem deslocar valores por conta própria.
3. Produzir diagnóstico com código, gravidade, localização, coluna quando identificável, esperado, encontrado e ação sugerida. Contar registros válidos, ambíguos e campos vazios separadamente. Agrupar ocorrências repetidas e mostrar até 10 exemplos por resposta, com total e opção de consultar os demais. Se aspas abertas impedirem encontrar o próximo registro, marcar o restante como não verificado. Se o delimitador for ambíguo, pedir confirmação. Ao exceder 50 mil células, salvar o arquivo, interromper a análise e informar o limite.
4. Entregar ao agente o resumo e a parte necessária para a pergunta. Exibir um aviso compacto na mensagem com as linhas afetadas mesmo se o modelo omitir o alerta. Usar o canal de metadados já existente para persistir apenas o resumo. Nunca inserir conteúdo bruto do arquivo nas instruções do sistema.
5. Avaliar a cobertura da operação na API. Campo vazio em coluna irrelevante permite cálculo completo. Campo numérico ausente não equivale a zero. Linha desalinhada fica fora do mapeamento confiável. Se houver impacto possível, informar quantos registros ficaram de fora e oferecer resultado parcial identificado ou solicitar correção. Não divulgar um total definitivo nem exportar como completo nesses casos. Sem fronteiras confiáveis, responder com o diagnóstico e a orientação de reparo.

**Caso real.** No original, são 60 registros, dos quais 57 têm nove campos e três têm oito. Mensagem esperada para o agente explicar ao usuário:

> As linhas 35 a 37 têm 8 campos em vez de 9. Pelos registros vizinhos, provavelmente falta o canal de Marketing em outubro, novembro e dezembro. Confirme se o canal deve ficar vazio ou informe o valor. O faturamento anual completo depende dessas linhas.

O arquivo corrigido tem nove posições em todas as linhas. O canal vazio não impede comparar faturamento e meta. Se a pergunta for sobre canais, mostrar a categoria sem informação separadamente. Não presumir “Parceiros”.

## 2. Consultar o arquivo certo quando necessário

| Alternativa | Consequência |
| --- | --- |
| Reenviar o CSV ou a prévia a cada pergunta | Aumenta tokens e exposição de dados. Uma amostra ainda pode omitir os meses relevantes. |
| Classificar cada pergunta com outra chamada ao modelo | Aumenta latência e consome a cota gratuita mesmo em perguntas simples. |
| **Referência curta e ferramentas sob demanda** | O modelo escolhe consultar na própria chamada do chat. A API resolve a fonte autorizada e retorna apenas o necessário. |

### Seleção e persistência

- Anexo ou seleção explícita ganha prioridade. Sem seleção, consultar em [MessagesRepository](../../apps/api/src/conversations/messages.repository.ts) a última mensagem do usuário com referência explícita válida, limitada à conversa e ao instante da pergunta. Buscar apenas metadados, independentemente da janela de 20 mensagens. Usar o ID em `metadata.file`, pois reutilizar arquivo não muda a mensagem proprietária.
- Ignorar uploads pendentes, outras conversas e saídas automáticas como `resultado.csv`. Uma saída só se torna fonte se o usuário a selecionar ou pedir por ela sem ambiguidade. Disponibilizar nomes e IDs curtos das fontes recentes, distinguindo original de derivado. Se houver duas fontes plausíveis sem referência clara, perguntar qual usar. Manter o seletor manual existente.
- Ao usar uma ferramenta, salvar na resposta a referência efetivamente consultada, escopo, cobertura e avisos. Na regeneração, recuperar a fonte daquele turno antes de remover a resposta. Uma consulta sem anexo não deve criar outro upload, mudar a identidade da pergunta ou duplicar um cartão. Se a fonte sumir, indicar indisponibilidade sem trocar silenciosamente.
- Mostrar no chat “Disponível nesta conversa” e, após a consulta, “Consultado” com nome e intervalo ou contagem. Permitir trocar a fonte e enviar uma pergunta sem usar arquivos. O estado persistente é do servidor, inclusive ao recarregar a página.

### Fluxo do modelo e da API

1. Em cada turno, incluir só uma referência curta com nome, formato e origem das fontes elegíveis. Não incluir linhas, prévias ou bytes nos turnos seguintes por padrão. Informar ao modelo que consulte os dados antes de responder sobre valores ausentes do histórico e que não peça reenvio enquanto a fonte estiver disponível.
2. Adaptar `fileTools` para receber um carregador assíncrono. Validar novamente dono, conversa e vínculo a cada acesso. Ler e analisar uma vez por arquivo consultado no turno, com cache em memória restrito ao pedido. Reutilizar `readFile` para inspeção, cabeçalho e intervalos. Na primeira mensagem com anexo explícito incluir o diagnóstico inicial automaticamente.
3. Extrair a lógica tabular de `transformCsv` para uma consulta compartilhada. Permitir consultar sem gerar download. Só criar arquivo com pedido de exportação. Para metas, aceitar agrupamento, duas somas e comparação entre elas após agrupar. Para comparação por registro, comparar diretamente os dois valores. Validar colunas, datas, escopo e valores antes de calcular. Trabalhar em centavos e devolver apenas grupos, totais, cobertura e fonte. Sem SQL livre.
4. Preservar os três passos do chat. No exemplo, primeiro inspecionar o cabeçalho, depois consultar e por último responder. O resumo de `prepareStep` deve incluir resultados e alertas da consulta. Manter o orçamento de 6 mil caracteres de conteúdo por turno. Se a referência não bastar para identificar a fonte, pedir esclarecimento em vez de adivinhar.
5. Manter a busca web em perguntas independentes. Com anexo explícito ou após optar por consultar o arquivo, desativar busca externa naquele turno. Impedir chamadas paralelas de web e arquivo no mesmo passo com uma trava por turno no executor. Não repassar valores do CSV ao buscador. O histórico pode conter respostas anteriores com valores, portanto a regra também vale para a composição da consulta web.
6. Uma pergunta como “Como funciona o ano bissexto?” deve terminar sem carregar bytes. A disponibilidade da ferramenta não garante que todo provedor vá acioná-la. Verificar esse comportamento com os modelos disponíveis e permitir forçar a consulta pelo seletor manual. Evitar classificador adicional na primeira versão.

## Ordem de implementação e aceite

| Entrega | Verificação mínima |
| --- | --- |
| A · Separar envio e análise | Original aceito, linhas 35–37 identificadas, sem deslocar valores. Testar campo vazio explícito, aspas não fechadas e campo multilinha. |
| B · Recuperar referência e carregar sob demanda | Após recarga e mais de 20 mensagens, uma pergunta relacionada usa o original. Pergunta independente não lê bytes. Duas fontes ambíguas pedem escolha. Outra conversa não tem acesso. |
| C · Consultar metas sem exportação automática | Reproduzir a captura com modelo simulado, depois com provedor disponível e dados fictícios. Confirmar que a segunda pergunta não exige upload e que o ranking gerado não substituiu a fonte. |
| D · Conferir interface e regressões | Validar aviso, origem consultada, regeneração, busca independente e cancelamento. Rodar `pnpm test`, `pnpm typecheck` e `pnpm lint`. |

**Valores de referência calculados diretamente no CSV corrigido.** Tecnologia lidera com R$ 2.858.500,00. Para “Quais meses ficaram abaixo da meta?”, o contexto admite duas leituras. Se o foco for Tecnologia, somente fevereiro (R$ 176.800,00 contra R$ 178.000,00). Para a empresa inteira, comparar as somas de cada mês e retornar janeiro, fevereiro, junho e agosto. Explicitar o escopo ou apresentar as duas leituras quando couber. Nunca somar meses isolados abaixo da meta de cada departamento como se fossem o consolidado.

**Custo técnico previsto.** Reutilizar NestJS, PostgreSQL, Prisma, AI SDK, Zod e csv-parse. Usar metadados JSON existentes, sem migração inicial, biblioteca nova, embeddings ou banco vetorial. Medir desempenho antes de persistir índices ou diagnósticos detalhados. Implementar após aprovação.
