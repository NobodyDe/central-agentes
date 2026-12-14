import type { ChatRequest, MessageMetadata } from "@central-agentes/contracts";
import {
  ConflictException,
  Logger,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Message } from "@prisma/client";
import {
  APICallError,
  JsonToSseTransformStream,
  type UIMessageChunk,
} from "ai";
import { MockLanguageModelV4, simulateReadableStream } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FilesService } from "../files/files.service.js";
import type { LlmService } from "../llm/llm.service.js";
import {
  LLM_ERROR_MESSAGES,
  ModelUnavailableError,
  toLlmFailure,
} from "../llm/llm-errors.js";
import type { CurrentUserService } from "../users/current-user.service.js";
import { WebSearchService } from "../web-search/web-search.service.js";
import { ChatService } from "./chat.service.js";
import type { ConversationsRepository } from "./conversations.repository.js";
import type {
  LlmCallsRepository,
  RecordLlmCallInput,
} from "./llm-calls.repository.js";
import { textOf } from "./message-text.js";
import type { MessagesRepository } from "./messages.repository.js";

type StreamPart =
  Awaited<
    ReturnType<MockLanguageModelV4["doStream"]>
  >["stream"] extends ReadableStream<infer P>
    ? P
    : never;

const date = new Date("2026-01-02T00:00:00.000Z");

const userRow = (over: Partial<Message> = {}): Message => ({
  id: "m1",
  conversationId: "c1",
  role: "user",
  parts: [{ type: "text", text: "Oi" }],
  metadata: null,
  status: "completa",
  createdAt: date,
  ...over,
});

const request = (over: Partial<ChatRequest> = {}): ChatRequest => ({
  trigger: "submit-message",
  message: { id: "m1", role: "user", parts: [{ type: "text", text: "Oi" }] },
  ...over,
});

const apiError = (statusCode: number) =>
  new APICallError({
    message: "falha do provedor",
    url: "https://provedor.test",
    requestBodyValues: {},
    statusCode,
    isRetryable: false,
  });

const text = (...deltas: string[]): StreamPart[] => [
  { type: "text-start", id: "t1" },
  ...deltas.map(
    (delta): StreamPart => ({ type: "text-delta", id: "t1", delta }),
  ),
];

const finish = (): StreamPart => ({
  type: "finish",
  finishReason: { unified: "stop", raw: "stop" },
  usage: {
    inputTokens: {
      total: 10,
      noCache: 10,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: { total: 5, text: 5, reasoning: undefined },
  },
});

const streamingModel = (
  chunks: StreamPart[],
  chunkDelayInMs: number | null = null,
) =>
  new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({ chunks, chunkDelayInMs }),
    }),
  });

// Emite as partes e depois o stream quebra (ex.: conexão caiu no meio).
const breakingModel = (chunks: StreamPart[], error: unknown) =>
  new MockLanguageModelV4({
    doStream: async () => ({
      stream: new ReadableStream<StreamPart>({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(chunk);
          setTimeout(() => controller.error(error), 10);
        },
      }),
    }),
  });

const errorChunks = (chunks: UIMessageChunk[]) =>
  chunks.filter((chunk) => chunk.type === "error");

const readAll = async (
  stream: ReadableStream<UIMessageChunk>,
  onChunk: (chunk: UIMessageChunk) => void = () => {},
): Promise<UIMessageChunk[]> => {
  const chunks: UIMessageChunk[] = [];
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) return chunks;
    chunks.push(value);
    onChunk(value);
  }
};

// Status que o cliente vê na metadata do chunk `finish`.
const finishStatus = (chunks: UIMessageChunk[]) => {
  const finish = chunks.find((chunk) => chunk.type === "finish");
  return finish?.type === "finish"
    ? (finish.messageMetadata as MessageMetadata | undefined)?.status
    : undefined;
};

const streamedText = (chunks: UIMessageChunk[]): string =>
  chunks
    .map((chunk) => (chunk.type === "text-delta" ? chunk.delta : ""))
    .join("");

const toolCall = (): StreamPart[] => [
  {
    type: "tool-call",
    toolCallId: "call1",
    toolName: "webSearch",
    input: JSON.stringify({ query: "clima" }),
  },
  {
    type: "finish",
    finishReason: { unified: "tool-calls", raw: "tool_calls" },
    usage: {
      inputTokens: {
        total: 10,
        noCache: 10,
        cacheRead: undefined,
        cacheWrite: undefined,
      },
      outputTokens: { total: 5, text: 5, reasoning: undefined },
    },
  },
];

// Modelo que responde conforme o número da chamada (0 = primeira).
const perCallModel = (chunksFor: (call: number) => StreamPart[]) => {
  let calls = 0;
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({ chunks: chunksFor(calls++) }),
    }),
  });
};

const searchBackend = () => ({
  search: vi
    .fn()
    .mockResolvedValue([{ title: "T", url: "https://ex.test", content: "C" }]),
});

const noWebSearch = {
  tools: () => undefined,
  instructions: () => undefined,
};

const setup = (
  model: MockLanguageModelV4 = streamingModel([]),
  webSearch: unknown = noWebSearch,
) => {
  const conversations = {
    findForUser: vi.fn().mockResolvedValue({
      id: "c1",
      userId: "u1",
      agentId: "a1",
      title: null,
      createdAt: date,
      updatedAt: date,
      agent: {
        id: "a1",
        modelId: "groq:openai/gpt-oss-120b",
        instructions: null,
      },
    }),
    setTitleIfEmpty: vi.fn().mockResolvedValue(undefined),
  };
  const messages = {
    recentFiles: vi.fn().mockResolvedValue([]),
    previousSource: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    create: vi
      .fn()
      .mockImplementation(async (data) =>
        userRow({ ...data, createdAt: date }),
      ),
    listLatest: vi.fn().mockResolvedValue([userRow()]),
    deleteAssistantAfter: vi.fn().mockResolvedValue(0),
  };
  const llmCalls = {
    record: vi
      .fn<(input: RecordLlmCallInput) => Promise<void>>()
      .mockResolvedValue(undefined),
  };
  const llm = {
    getModel: vi.fn().mockReturnValue(model),
    describeError: toLlmFailure,
  };
  const user = { userId: () => "u1" };
  const files = { get: vi.fn() };
  const service = new ChatService(
    conversations as unknown as ConversationsRepository,
    messages as unknown as MessagesRepository,
    llmCalls as unknown as LlmCallsRepository,
    llm as unknown as LlmService,
    user as unknown as CurrentUserService,
    webSearch as WebSearchService,
    files as unknown as FilesService,
  );
  return { conversations, messages, llmCalls, llm, model, service, files };
};

const recorded = async (
  llmCalls: ReturnType<typeof setup>["llmCalls"],
): Promise<RecordLlmCallInput> => {
  await vi.waitFor(() => expect(llmCalls.record).toHaveBeenCalledTimes(1));
  return llmCalls.record.mock.calls[0]?.[0] as RecordLlmCallInput;
};

describe("ChatService.reply", () => {
  const original = {
    id: crypto.randomUUID(),
    name: "fonte.csv",
    size: 45,
    selected: true,
    generated: false,
  };
  it("consulta a fonte em dois passos sem reenviar bytes ou gerar outro download", async () => {
    const model = perCallModel((call) =>
      call === 0
        ? [
            {
              type: "tool-call",
              toolCallId: `c${call}`,
              toolName: "queryCsv",
              input: JSON.stringify({
                groupBy: "mes",
                left: "valor",
                operator: "lt",
                right: "meta",
              }),
            },
            ...toolCall().slice(1),
          ]
        : [...text("Fevereiro"), { type: "text-end", id: "t1" }, finish()],
    );
    const { service, messages, files, llmCalls } = setup(model);
    messages.recentFiles.mockResolvedValue([
      original,
      {
        ...original,
        id: crypto.randomUUID(),
        name: "resultado.csv",
        selected: false,
        generated: true,
      },
    ]);
    files.get.mockResolvedValue({
      ...original,
      messageId: "old",
      bytes: Buffer.from("mes,valor,meta\nJan,300,100\nFev,25,100"),
    });
    const followup = request();
    followup.message.parts[0].text = "Quais meses ficaram abaixo da meta?";
    await readAll(
      await service.reply("c1", followup, new AbortController().signal),
    );
    expect(model.doStreamCalls[0]?.toolChoice).toMatchObject({
      type: "tool",
      toolName: "queryCsv",
    });
    expect(model.doStreamCalls[0]?.tools?.map((t) => t.name)).toEqual([
      "queryCsv",
    ]);
    expect(files.get).toHaveBeenCalledExactlyOnceWith("c1", original.id);
    expect(JSON.stringify(model.doStreamCalls[0]?.prompt)).not.toContain("Fev");
    expect(JSON.stringify(model.doStreamCalls[1]?.prompt)).toContain("25,00");
    const saved = await recorded(llmCalls);
    expect(saved.reply?.file).toBeUndefined();
    expect(saved.reply?.metadata).toMatchObject({
      consulted: { file: { id: original.id } },
    });
  });
  it("não carrega o arquivo em perguntas independentes nem mistura dados com busca", async () => {
    const backend = searchBackend();
    const model = perCallModel((call) =>
      !call
        ? toolCall()
        : [...text("OK"), { type: "text-end", id: "t1" }, finish()],
    );
    const { service, messages, files } = setup(
      model,
      new WebSearchService(backend),
    );
    messages.recentFiles.mockResolvedValue([original]);
    const input = request();
    input.message.parts[0].text = "clima";
    await readAll(
      await service.reply("c1", input, new AbortController().signal),
    );
    expect(backend.search).toHaveBeenCalledTimes(1);
    expect(files.get).not.toHaveBeenCalled();
  });
  it("não oferece leitura quando o usuário dispensa os anexos", async () => {
    const { service, model, messages } = setup(
      streamingModel([...text("OK"), { type: "text-end", id: "t1" }, finish()]),
    );
    await readAll(
      await service.reply(
        "c1",
        request({ skipFiles: true }),
        new AbortController().signal,
      ),
    );
    expect(messages.recentFiles).not.toHaveBeenCalled();
    expect(JSON.stringify(model.doStreamCalls[0]?.tools)).not.toContain(
      "readFile",
    );
  });
  it("mantém o aviso na resposta mesmo se o modelo omitir o diagnóstico", async () => {
    const { service, files, llmCalls } = setup(
      streamingModel([...text("OK"), { type: "text-end", id: "t1" }, finish()]),
    );
    files.get.mockResolvedValue({
      ...original,
      bytes: Buffer.from("a,b\n1\n2\n3"),
    });
    await readAll(
      await service.reply(
        "c1",
        request({ fileId: original.id }),
        new AbortController().signal,
      ),
    );
    expect((await recorded(llmCalls)).reply?.metadata).toMatchObject({
      consulted: { warning: expect.stringContaining("Linha 4") },
    });
  });
  it("edita Markdown em cópia e descarta a saída se houver cancelamento", async () => {
    for (const cancel of [false, true]) {
      const model = perCallModel((call) =>
        call === 0
          ? [
              {
                type: "tool-call",
                toolCallId: "edit",
                toolName: "editText",
                input: JSON.stringify({ find: "antigo", text: "novo" }),
              },
              ...toolCall().slice(1),
            ]
          : [...text("Pronto"), { type: "text-end", id: "t1" }, finish()],
      );
      const { service, files, llmCalls } = setup(model);
      const fileId = crypto.randomUUID();
      const bytes = Buffer.from("# antigo");
      files.get.mockResolvedValue({
        id: fileId,
        name: "nota.md",
        size: bytes.length,
        bytes,
      });
      const controller = new AbortController();
      const chunks = await readAll(
        await service.reply("c1", request({ fileId }), controller.signal),
        (chunk) => {
          if (cancel && chunk.type === "tool-output-available")
            controller.abort();
        },
      );
      expect(bytes.toString()).toBe("# antigo");
      const saved = await recorded(llmCalls);
      expect(saved.reply?.file?.bytes.toString()).toBe(
        cancel ? undefined : "# novo",
      );
      if (cancel) expect(JSON.stringify(chunks)).not.toContain('"file":{"id"');
    }
  });

  it("cria TXT sem anexo e não anuncia download se a gravação falhar", async () => {
    const model = perCallModel((call) =>
      call === 0
        ? [
            {
              type: "tool-call",
              toolCallId: "create",
              toolName: "createFile",
              input: JSON.stringify({ name: "nota.txt", content: "Olá" }),
            },
            ...toolCall().slice(1),
          ]
        : [...text("Pronto"), { type: "text-end", id: "t1" }, finish()],
    );
    const { service, llmCalls } = setup(model);
    llmCalls.record.mockRejectedValueOnce(new Error("storage"));
    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );
    expect((await recorded(llmCalls)).reply?.file?.bytes.toString()).toBe(
      "Olá",
    );
    expect(chunks.at(-1)).toMatchObject({ type: "error" });
  });
  it("processa o CSV sem busca web e confirma a saída depois da gravação", async () => {
    const model = perCallModel((call) =>
      call < 2
        ? [
            {
              type: "tool-call",
              toolCallId: `f${call}`,
              toolName: call ? "transformCsv" : "readFile",
              input: call ? '{"sum":"Valor"}' : '{"start":1,"count":1}',
            },
            ...toolCall().slice(1),
          ]
        : [...text("Pronto"), { type: "text-end", id: "t1" }, finish()],
    );
    const { service, files, llmCalls } = setup(
      model,
      new WebSearchService(searchBackend()),
    );
    const fileId = crypto.randomUUID();
    files.get.mockResolvedValue({
      id: fileId,
      name: "dados.csv",
      size: 20,
      bytes: Buffer.from("Loja;Valor\nA;4,50\nB;6,20"),
    });
    const chunks = await readAll(
      await service.reply(
        "c1",
        request({ fileId }),
        new AbortController().signal,
      ),
    );
    expect(JSON.stringify(model.doStreamCalls[0]?.tools)).not.toContain(
      "webSearch",
    );
    expect(JSON.stringify(model.doStreamCalls[2]?.prompt)).toContain("10,70");
    const saved = await recorded(llmCalls);
    expect(saved.reply?.file?.bytes.toString()).toContain("10,70");
    expect(chunks.at(-1)).toMatchObject({
      type: "message-metadata",
      messageMetadata: { file: { id: saved.reply?.file?.id } },
    });
  });

  it("recusa trocar o anexo ao reenviar uma pergunta", async () => {
    const { service, messages } = setup();
    messages.findById.mockResolvedValue(
      userRow({
        metadata: { file: { id: crypto.randomUUID(), name: "a.md", size: 1 } },
      }),
    );
    await expect(
      service.reply("c1", request(), new AbortController().signal),
    ).rejects.toThrow(ConflictException);
  });
  beforeEach(() => {
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normal: devolve o texto e grava pergunta, resposta e tokens", async () => {
    const { messages, llmCalls, service } = setup(
      streamingModel([
        ...text("Olá"),
        { type: "text-end", id: "t1" },
        finish(),
      ]),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(streamedText(chunks)).toBe("Olá");
    expect(finishStatus(chunks)).toBe("completa");
    expect(messages.create).toHaveBeenCalledWith({
      id: "m1",
      conversationId: "c1",
      role: "user",
      parts: [{ type: "text", text: "Oi" }],
      status: "completa",
    });
    const input = await recorded(llmCalls);
    expect(input).toMatchObject({
      conversationId: "c1",
      userId: "u1",
      agentId: "a1",
      provider: "groq",
      model: "openai/gpt-oss-120b",
      status: "ok",
      errorCode: null,
      finishReason: "stop",
    });
    expect(input.usage).toEqual({
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
    });
    expect(input.reply?.status).toBe("completa");
    expect(textOf(input.reply?.parts)).toBe("Olá");
    const start = chunks.find((chunk) => chunk.type === "start");
    expect(start?.type === "start" && start.messageId).toBe(input.reply?.id);
  });

  it("envia as instruções do agente ao modelo", async () => {
    const { conversations, model, service } = setup(
      streamingModel([
        ...text("Olá"),
        { type: "text-end", id: "t1" },
        finish(),
      ]),
    );
    const found = await conversations.findForUser();
    conversations.findForUser.mockResolvedValue({
      ...found,
      agent: { ...found.agent, instructions: "Seja breve." },
    });

    await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    const system = model.doStreamCalls[0]?.prompt.find(
      (message) => message.role === "system",
    );
    expect(system?.content).toContain(
      "<agent_instructions>\nSeja breve.\n</agent_instructions>",
    );
  });

  it("falha antes do texto: erro em português, só a chamada é gravada", async () => {
    const { messages, llmCalls, service } = setup(
      new MockLanguageModelV4({
        doStream: async () => {
          throw apiError(429);
        },
      }),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(chunks).toContainEqual({
      type: "error",
      errorText: LLM_ERROR_MESSAGES.rate_limit,
    });
    const input = await recorded(llmCalls);
    expect(input).toMatchObject({
      status: "erro",
      errorCode: "rate_limit",
      reply: null,
    });
    expect(messages.create).toHaveBeenCalled();
  });

  it("texto parcial e depois erro: grava o trecho com status erro", async () => {
    const { llmCalls, service } = setup(
      streamingModel([...text("Olá"), { type: "error", error: apiError(503) }]),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    // O cliente vê o mesmo status que fica no banco.
    expect(finishStatus(chunks)).toBe("erro");
    const input = await recorded(llmCalls);
    expect(input.status).toBe("erro");
    expect(input.errorCode).toBe("provider_unavailable");
    expect(input.reply?.status).toBe("erro");
    expect(textOf(input.reply?.parts)).toBe("Olá");
  });

  it("stream do provedor quebra no meio: trecho, um erro em português e status erro", async () => {
    const { llmCalls, service } = setup(
      breakingModel(text("Ol"), apiError(503)),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(streamedText(chunks)).toBe("Ol");
    expect(errorChunks(chunks)).toEqual([
      { type: "error", errorText: LLM_ERROR_MESSAGES.provider_unavailable },
    ]);
    const input = await recorded(llmCalls);
    expect(input.status).toBe("erro");
    expect(input.errorCode).toBe("provider_unavailable");
    expect(input.reply?.status).toBe("erro");
    expect(textOf(input.reply?.parts)).toBe("Ol");
  });

  it("erro já enviado e depois o stream quebra: um só chunk de erro", async () => {
    const { llmCalls, service } = setup(
      breakingModel(
        [...text("Ol"), { type: "error", error: apiError(429) }],
        apiError(503),
      ),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(errorChunks(chunks)).toEqual([
      { type: "error", errorText: LLM_ERROR_MESSAGES.rate_limit },
    ]);
    expect((await recorded(llmCalls)).errorCode).toBe("rate_limit");
  });

  it("log da falha: só código, modelo, conversa e status HTTP", async () => {
    const { llmCalls, service } = setup(
      new MockLanguageModelV4({
        doStream: async () => {
          throw new APICallError({
            message: "mensagem-do-provedor",
            url: "https://provedor.test",
            requestBodyValues: { segredo: "corpo-da-requisicao" },
            statusCode: 429,
            responseBody: "corpo-da-resposta",
            isRetryable: false,
          });
        },
      }),
    );

    await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );
    await recorded(llmCalls);

    const lines = vi
      .mocked(Logger.prototype.warn)
      .mock.calls.map(([line]) => String(line));
    expect(lines).toHaveLength(1);
    for (const expected of [
      "rate_limit",
      "groq:openai/gpt-oss-120b",
      "c1",
      "429",
    ]) {
      expect(lines[0]).toContain(expected);
    }
    for (const leaked of ["mensagem-do-provedor", "corpo-da", "Oi"]) {
      expect(lines[0]).not.toContain(leaked);
    }
  });

  it("aborto: grava o trecho como interrompida", async () => {
    const { llmCalls, service } = setup(
      streamingModel(
        [...text("Olá", " mundo"), { type: "text-end", id: "t1" }, finish()],
        30,
      ),
    );
    const controller = new AbortController();

    await readAll(
      await service.reply("c1", request(), controller.signal),
      (chunk) => {
        if (chunk.type === "text-delta") controller.abort();
      },
    );

    const input = await recorded(llmCalls);
    expect(input.status).toBe("interrompida");
    expect(input.reply?.status).toBe("interrompida");
    expect(textOf(input.reply?.parts)).toBe("Olá");
  });

  it("cliente desconecta esperando o provedor: interrompida, sem log de falha", async () => {
    // Como o fetch do provedor: só termina quando o sinal aborta.
    const { llmCalls, service } = setup(
      new MockLanguageModelV4({
        doStream: ({ abortSignal }) =>
          new Promise((_, reject) => {
            abortSignal?.addEventListener(
              "abort",
              () => reject(abortSignal.reason),
              { once: true },
            );
          }),
      }),
    );
    const controller = new AbortController();
    // Mesma cadeia do pipeUIMessageStreamToResponse.
    const reader = (await service.reply("c1", request(), controller.signal))
      .pipeThrough(new JsonToSseTransformStream())
      .pipeThrough(new TextEncoderStream())
      .getReader();
    await reader.read();

    // Como o ChatController e o pipeUIMessageStreamToResponse no "close".
    controller.abort();
    await reader.cancel(new Error("Client disconnected."));

    const input = await recorded(llmCalls);
    expect(input.status).toBe("interrompida");
    expect(input.reply).toBeNull();
    expect(Logger.prototype.warn).not.toHaveBeenCalled();
  });

  it.each([
    ["tentar de novo", "regenerate-message"],
    ["reenvio de mensagem já respondida", "submit-message"],
  ] as const)(
    "%s: não duplica a pergunta e apaga as respostas depois dela",
    async (_caso, trigger) => {
      const { messages, llmCalls, service } = setup(
        streamingModel([
          ...text("Olá"),
          { type: "text-end", id: "t1" },
          finish(),
        ]),
      );
      const createdAt = new Date("2026-01-01T10:00:00.000Z");
      messages.findById.mockResolvedValue(userRow({ createdAt }));

      await readAll(
        await service.reply(
          "c1",
          request({ trigger }),
          new AbortController().signal,
        ),
      );

      expect(messages.create).not.toHaveBeenCalled();
      expect(messages.deleteAssistantAfter).toHaveBeenCalledWith(
        "c1",
        createdAt,
      );
      await recorded(llmCalls);
    },
  );

  it.each([
    ["de outra conversa", userRow({ conversationId: "c2" })],
    [
      "nesta conversa com outro texto",
      userRow({ parts: [{ type: "text", text: "Outro" }] }),
    ],
  ])(
    "id já usado %s: ConflictException sem gravar nem chamar o modelo",
    async (_caso, existing) => {
      const { messages, llmCalls, model, service } = setup();
      messages.findById.mockResolvedValue(existing);

      await expect(
        service.reply("c1", request(), new AbortController().signal),
      ).rejects.toThrow(
        new ConflictException("Já existe uma mensagem com este id."),
      );
      expect(messages.create).not.toHaveBeenCalled();
      expect(llmCalls.record).not.toHaveBeenCalled();
      expect(model.doStreamCalls).toHaveLength(0);
    },
  );

  it("janela de histórico: últimas 20 mensagens, sem as de erro", async () => {
    const { messages, llmCalls, model, service } = setup(
      streamingModel([
        ...text("Olá"),
        { type: "text-end", id: "t1" },
        finish(),
      ]),
    );
    messages.listLatest.mockResolvedValue([
      userRow({ id: "u0", parts: [{ type: "text", text: "Antes" }] }),
      userRow({
        id: "a0",
        role: "assistant",
        parts: [{ type: "text", text: "Resposta" }],
        metadata: { model: "groq:openai/gpt-oss-120b" },
      }),
      userRow(),
    ]);

    await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(messages.listLatest).toHaveBeenCalledWith("c1", {
      limit: 20,
      excludeStatuses: ["erro"],
    });
    expect(model.doStreamCalls[0]?.prompt.map((m) => m.role)).toEqual([
      "user",
      "assistant",
      "user",
    ]);
    await recorded(llmCalls);
  });

  it("janela de histórico começa numa pergunta: descarta respostas no início", async () => {
    const { messages, llmCalls, model, service } = setup(
      streamingModel([
        ...text("Olá"),
        { type: "text-end", id: "t1" },
        finish(),
      ]),
    );
    const reply = (id: string, text: string) =>
      userRow({
        id,
        role: "assistant",
        parts: [{ type: "text", text }],
        metadata: { model: "groq:openai/gpt-oss-120b" },
      });
    messages.listLatest.mockResolvedValue([
      reply("a0", "Resposta cortada"),
      reply("a1", "Outra resposta cortada"),
      userRow({ id: "u1", parts: [{ type: "text", text: "Antes" }] }),
      reply("a2", "Resposta"),
      userRow(),
    ]);

    await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    const prompt = model.doStreamCalls[0]?.prompt ?? [];
    expect(prompt.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(JSON.stringify(prompt)).not.toContain("cortada");
    await recorded(llmCalls);
  });

  it("falha ao gravar a resposta: loga sem o texto, não relança e o stream termina", async () => {
    const { llmCalls, service } = setup(
      streamingModel([
        ...text("Olá"),
        { type: "text-end", id: "t1" },
        finish(),
      ]),
    );
    llmCalls.record.mockRejectedValue(
      Object.assign(
        new Error("Unique constraint failed: parts = Oi texto-da-conversa"),
        { name: "PrismaClientKnownRequestError", code: "P2002" },
      ),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(finishStatus(chunks)).toBe("completa");
    await vi.waitFor(() =>
      expect(Logger.prototype.error).toHaveBeenCalledTimes(1),
    );
    const line = String(vi.mocked(Logger.prototype.error).mock.calls[0]?.[0]);
    for (const expected of ["c1", "PrismaClientKnownRequestError", "P2002"]) {
      expect(line).toContain(expected);
    }
    for (const leaked of ["Oi", "texto-da-conversa", "Unique constraint"]) {
      expect(line).not.toContain(leaked);
    }
  });

  it("pesquisa web: chama a ferramenta e responde no passo seguinte", async () => {
    const backend = searchBackend();
    const model = perCallModel((call) =>
      call === 0
        ? toolCall()
        : [...text("Resposta"), { type: "text-end", id: "t1" }, finish()],
    );
    const { llmCalls, service } = setup(model, new WebSearchService(backend));

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(model.doStreamCalls).toHaveLength(2);
    expect(streamedText(chunks)).toBe("Resposta");
    const first = model.doStreamCalls[0]?.prompt[0];
    expect(first?.role).toBe("system");
    expect(JSON.stringify(first)).toContain("webSearch");
    expect(backend.search).toHaveBeenCalledWith("clima", expect.anything());
    const { reply } = await recorded(llmCalls);
    const parts = reply?.parts as { type: string }[];
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-webSearch",
        state: "output-available",
        output: {
          results: [{ title: "T", url: "https://ex.test", content: "C" }],
        },
      }),
    );
    expect(textOf(parts)).toBe("Resposta");
  });

  it("último passo: responde sem ferramenta, com os resultados em texto", async () => {
    const model = perCallModel((call) =>
      call < 2
        ? toolCall()
        : [...text("Resposta"), { type: "text-end", id: "t1" }, finish()],
    );
    const { llmCalls, service } = setup(
      model,
      new WebSearchService(searchBackend()),
    );

    const chunks = await readAll(
      await service.reply("c1", request(), new AbortController().signal),
    );

    expect(model.doStreamCalls).toHaveLength(3);
    expect(streamedText(chunks)).toBe("Resposta");
    const last = model.doStreamCalls[2];
    expect(last?.tools ?? []).toHaveLength(0);
    const prompt = last?.prompt ?? [];
    expect(prompt.some((m) => m.role === "tool")).toBe(false);
    const final = prompt[prompt.length - 1];
    expect(final?.role).toBe("user");
    expect(JSON.stringify(final)).toContain("Resultados das pesquisas na web");
    expect(JSON.stringify(final)).toContain("https://ex.test");
    await recorded(llmCalls);
  });

  it("histórico: partes de ferramenta antigas não vão para o modelo", async () => {
    const model = streamingModel([
      ...text("Olá"),
      { type: "text-end", id: "t1" },
      finish(),
    ]);
    const { messages, llmCalls, service } = setup(model);
    messages.listLatest.mockResolvedValue([
      userRow(),
      userRow({
        id: "m2",
        role: "assistant",
        parts: [
          { type: "step-start" },
          {
            type: "tool-webSearch",
            toolCallId: "old",
            state: "output-available",
            input: { query: "antiga" },
            output: { results: [] },
          },
          { type: "text", text: "Antes" },
        ],
        metadata: { status: "completa" },
      }),
      userRow({ id: "m3", parts: [{ type: "text", text: "De novo" }] }),
    ]);

    await readAll(
      await service.reply(
        "c1",
        request({
          message: {
            id: "m3",
            role: "user",
            parts: [{ type: "text", text: "De novo" }],
          },
        }),
        new AbortController().signal,
      ),
    );

    const prompt = JSON.stringify(model.doStreamCalls[0]?.prompt);
    expect(prompt).not.toContain("antiga");
    expect(prompt).not.toContain("tool-call");
    expect(prompt).toContain("Antes");
    await recorded(llmCalls);
  });

  it("modelo fora do catálogo: UnprocessableEntityException sem gravar", async () => {
    const { messages, llm, service } = setup();
    llm.getModel.mockImplementation(() => {
      throw new ModelUnavailableError("groq:openai/gpt-oss-120b");
    });

    await expect(
      service.reply("c1", request(), new AbortController().signal),
    ).rejects.toThrow(
      new UnprocessableEntityException(LLM_ERROR_MESSAGES.model_unavailable),
    );
    expect(messages.create).not.toHaveBeenCalled();
  });
});
