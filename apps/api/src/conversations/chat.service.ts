import { randomUUID } from "node:crypto";
import {
  type ChatRequest,
  HISTORY_LIMIT,
  type MessageMetadata,
  messageMetadataSchema,
  type UsageSummary,
} from "@central-agentes/contracts";
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Message, Prisma } from "@prisma/client";
import {
  APICallError,
  convertToModelMessages,
  isStepCount,
  type LanguageModel,
  type LanguageModelUsage,
  RetryError,
  streamText,
  toUIMessageStream,
  type UIMessage,
  type UIMessageChunk,
  validateUIMessages,
} from "ai";
import { LlmService } from "../llm/llm.service.js";
import {
  LLM_ERROR_MESSAGES,
  type LlmFailure,
  ModelUnavailableError,
} from "../llm/llm-errors.js";
import { parseModelId } from "../llm/model-catalog.js";
import { CurrentUserService } from "../users/current-user.service.js";
import { searchDigest } from "../web-search/search-digest.js";
import { WebSearchService } from "../web-search/web-search.service.js";
import { composeInstructions } from "./compose-instructions.js";
import { ConversationsRepository } from "./conversations.repository.js";
import {
  LlmCallsRepository,
  type RecordLlmCallInput,
} from "./llm-calls.repository.js";
import { textOf, titleFrom } from "./message-text.js";
import { MessagesRepository } from "./messages.repository.js";
import { decideOutcome } from "./reply-outcome.js";

// Cada passo é uma chamada ao provedor, e a cota grátis é pequena.
const MAX_STEPS = 3;

type ChatUIMessage = UIMessage<MessageMetadata>;

const toUIMessage = (row: Message) => ({
  id: row.id,
  role: row.role,
  parts: row.parts,
  ...(row.metadata !== null && { metadata: row.metadata }),
});

// Só o texto das respostas antigas volta ao modelo: poupa tokens e evita o erro
// do Gemini com chamadas de ferramenta antigas sem assinatura de pensamento.
const withoutToolParts = (message: ChatUIMessage): ChatUIMessage => ({
  ...message,
  parts: message.parts.filter(
    (part) => !part.type.startsWith("tool-") && part.type !== "dynamic-tool",
  ),
});

const usageSummary = (usage: LanguageModelUsage): UsageSummary => ({
  inputTokens: usage.inputTokens,
  outputTokens: usage.outputTokens,
  totalTokens: usage.totalTokens,
});

const usageRecord = (
  usage: LanguageModelUsage,
): NonNullable<RecordLlmCallInput["usage"]> => ({
  ...usageSummary(usage),
  reasoningTokens: usage.outputTokenDetails.reasoningTokens,
  cachedInputTokens: usage.inputTokenDetails.cacheReadTokens,
});

// Só nome e código: a mensagem do Prisma pode trazer texto da conversa.
const errorTag = (error: unknown): string => {
  if (!(error instanceof Error)) return "erro desconhecido";
  const { code } = error as { code?: unknown };
  return typeof code === "string" ? `${error.name} (${code})` : error.name;
};

// A janela das últimas mensagens pode começar no meio de um par; o histórico
// enviado ao modelo começa sempre numa pergunta.
const fromFirstUserMessage = (rows: Message[]): Message[] => {
  const start = rows.findIndex((row) => row.role === "user");
  return start === -1 ? [] : rows.slice(start);
};

// Se o stream quebrar no meio (ex.: conexão com o provedor caiu), o cliente
// ainda recebe um chunk de erro em português e o stream fecha normalmente.
const closeWithErrorChunk = (
  stream: ReadableStream<UIMessageChunk>,
  onError: (error: unknown) => string,
): ReadableStream<UIMessageChunk> => {
  const reader = stream.getReader();
  let sentError = false;
  // Cliente desconectou: a leitura pendente termina, mas não há mais o que enviar.
  let cancelled = false;
  return new ReadableStream<UIMessageChunk>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (cancelled) return;
        if (done) {
          controller.close();
          return;
        }
        sentError ||= value.type === "error";
        controller.enqueue(value);
      } catch (error) {
        if (cancelled) return;
        const errorText = onError(error);
        if (!sentError) controller.enqueue({ type: "error", errorText });
        controller.close();
      }
    },
    cancel: (reason) => {
      cancelled = true;
      return reader.cancel(reason);
    },
  });
};

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly conversations: ConversationsRepository,
    private readonly messages: MessagesRepository,
    private readonly llmCalls: LlmCallsRepository,
    private readonly llm: LlmService,
    private readonly currentUser: CurrentUserService,
    private readonly webSearch: WebSearchService,
  ) {}

  async reply(
    conversationId: string,
    request: ChatRequest,
    abortSignal: AbortSignal,
  ): Promise<ReadableStream<UIMessageChunk>> {
    const userId = this.currentUser.userId();
    const conversation = await this.conversations.findForUser(
      conversationId,
      userId,
    );
    if (conversation === null) {
      throw new NotFoundException("Conversa não encontrada.");
    }
    const { agent } = conversation;
    const model = this.resolveModel(agent.modelId);

    const { row: userMessage, existed } = await this.saveUserMessage(
      conversationId,
      request.message,
    );
    // Pergunta já gravada (tentar de novo ou reenvio): a resposta nova
    // substitui as que vieram depois dela.
    if (existed || request.trigger === "regenerate-message") {
      await this.messages.deleteAssistantAfter(
        conversationId,
        userMessage.createdAt,
      );
    }
    await this.conversations.setTitleIfEmpty(
      conversationId,
      titleFrom(textOf(request.message.parts)),
    );

    const rows = await this.messages.listLatest(conversationId, {
      limit: HISTORY_LIMIT,
      excludeStatuses: ["erro"],
    });
    const history = await validateUIMessages<ChatUIMessage>({
      messages: fromFirstUserMessage(rows).map(toUIMessage),
      // As mensagens do usuário não têm metadata.
      metadataSchema: messageMetadataSchema.optional(),
    });
    const modelMessages = await convertToModelMessages(
      history.map(withoutToolParts),
    );

    const startedAt = performance.now();
    const result = streamText({
      model,
      messages: modelMessages,
      abortSignal,
      tools: this.webSearch.tools(),
      instructions: composeInstructions(
        agent.instructions,
        this.webSearch.instructions(),
      ),
      stopWhen: isStepCount(MAX_STEPS),
      // O Gemini 3 insiste em pesquisar quando vê chamadas antigas, então o
      // último passo só recebe a conversa e os resultados em texto.
      prepareStep: ({ stepNumber, steps, initialMessages }) =>
        stepNumber === MAX_STEPS - 1
          ? {
              activeTools: [],
              toolChoice: "none",
              messages: [
                ...initialMessages,
                { role: "user", content: searchDigest(steps) },
              ],
            }
          : undefined,
      // Substitui o console.error padrão do SDK, que imprime o erro cru.
      onError: ({ error }) =>
        this.logFailure(conversationId, agent.modelId, error),
    });

    let usage: LanguageModelUsage | undefined;
    let failure: LlmFailure | undefined;
    const stream = toUIMessageStream({
      stream: result.stream,
      originalMessages: history,
      generateMessageId: randomUUID,
      messageMetadata: ({ part }): MessageMetadata | undefined => {
        if (part.type !== "finish") return undefined;
        usage = part.totalUsage;
        return {
          // Após um chunk de erro o SDK ainda emite `finish`.
          status: failure === undefined ? "completa" : "erro",
          model: agent.modelId,
          usage: usageSummary(usage),
        };
      },
      onError: (error) => {
        const described = this.llm.describeError(error);
        // O SDK chama de novo com `new Error(errorText)`; vale o primeiro erro.
        failure ??= described;
        return described.message;
      },
      onEnd: async ({
        responseMessage,
        isAborted,
        isCancelled,
        outcome,
        finishReason,
      }) => {
        // Stream do provedor que quebra (ex.: conexão caiu) não passa pelo onError.
        if (outcome.status === "failed") {
          failure ??= this.llm.describeError(outcome.error);
        }
        const { callStatus, messageStatus } = decideOutcome({
          failed: failure !== undefined,
          aborted: isAborted || isCancelled === true,
          hasText: textOf(responseMessage.parts).trim() !== "",
        });
        const { provider, model: providerModel } = parseModelId(agent.modelId);
        await this.record({
          conversationId,
          userId,
          agentId: agent.id,
          provider,
          model: providerModel,
          status: callStatus,
          errorCode: failure?.code ?? null,
          usage: usage === undefined ? null : usageRecord(usage),
          finishReason: finishReason ?? null,
          durationMs: Math.round(performance.now() - startedAt),
          reply:
            messageStatus === null
              ? null
              : {
                  id: responseMessage.id,
                  parts: responseMessage.parts as Prisma.InputJsonValue,
                  metadata: {
                    status: messageStatus,
                    model: agent.modelId,
                    ...(usage !== undefined && { usage: usageSummary(usage) }),
                  } satisfies MessageMetadata,
                  status: messageStatus,
                },
        });
      },
    });
    return closeWithErrorChunk(stream, (error) => {
      this.logFailure(conversationId, agent.modelId, error);
      return this.llm.describeError(error).message;
    });
  }

  // Só código, modelo, conversa e status HTTP: nada do texto do provedor.
  private logFailure(
    conversationId: string,
    modelId: string,
    error: unknown,
  ): void {
    const cause = RetryError.isInstance(error) ? error.lastError : error;
    const status =
      APICallError.isInstance(cause) && cause.statusCode !== undefined
        ? ` (HTTP ${cause.statusCode})`
        : "";
    this.logger.warn(
      `Falha na LLM ${modelId}, conversa ${conversationId}: ${this.llm.describeError(error).code}${status}`,
    );
  }

  private resolveModel(modelId: string): LanguageModel {
    try {
      return this.llm.getModel(modelId);
    } catch (error) {
      if (error instanceof ModelUnavailableError) {
        throw new UnprocessableEntityException(
          LLM_ERROR_MESSAGES.model_unavailable,
        );
      }
      throw error;
    }
  }

  private async saveUserMessage(
    conversationId: string,
    message: ChatRequest["message"],
  ): Promise<{ row: Message; existed: boolean }> {
    const existing = await this.messages.findById(message.id);
    if (existing === null) {
      const row = await this.messages.create({
        id: message.id,
        conversationId,
        role: "user",
        parts: message.parts,
        status: "completa",
      });
      return { row, existed: false };
    }
    if (
      existing.conversationId !== conversationId ||
      textOf(existing.parts) !== textOf(message.parts)
    ) {
      throw new ConflictException("Já existe uma mensagem com este id.");
    }
    return { row: existing, existed: true };
  }

  private async record(input: RecordLlmCallInput): Promise<void> {
    try {
      await this.llmCalls.record(input);
    } catch (error) {
      this.logger.error(
        `Não foi possível gravar a chamada à LLM da conversa ${input.conversationId}: ${errorTag(error)}`,
      );
    }
  }
}
