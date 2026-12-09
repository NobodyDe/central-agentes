import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AgentsService } from "../agents/agents.service.js";
import type { CurrentUserService } from "../users/current-user.service.js";
import type { ConversationsRepository } from "./conversations.repository.js";
import { ConversationsService } from "./conversations.service.js";
import type { MessagesRepository } from "./messages.repository.js";

const date = new Date("2026-01-02T00:00:00.000Z");

const convo = (over: Record<string, unknown> = {}) => ({
  id: "c1",
  userId: "u1",
  agentId: "a1",
  title: null,
  createdAt: date,
  updatedAt: date,
  ...over,
});

const setup = () => {
  const conversations = {
    listByUser: vi.fn().mockResolvedValue([
      {
        ...convo({ title: "Oi" }),
        agent: { name: "Agente" },
        messages: [{ parts: [{ type: "text", text: "olá  mundo" }] }],
      },
    ]),
    create: vi.fn().mockResolvedValue(convo()),
    findForUser: vi.fn().mockResolvedValue(convo()),
  };
  const messages = {
    listByConversation: vi.fn().mockResolvedValue([]),
  };
  const agents = {
    get: vi.fn().mockResolvedValue({ id: "a1", name: "Agente" }),
  };
  const user = { userId: () => "u1" };
  const service = new ConversationsService(
    conversations as unknown as ConversationsRepository,
    messages as unknown as MessagesRepository,
    agents as unknown as AgentsService,
    user as unknown as CurrentUserService,
  );
  return { conversations, messages, agents, service };
};

describe("ConversationsService", () => {
  it("create propaga 404 de agente inexistente", async () => {
    const { conversations, agents, service } = setup();
    agents.get.mockRejectedValue(
      new NotFoundException("Agente não encontrado."),
    );
    await expect(service.create({ agentId: "x" })).rejects.toThrow(
      NotFoundException,
    );
    expect(conversations.create).not.toHaveBeenCalled();
  });

  it("create devolve o resumo sem título nem prévia", async () => {
    const { conversations, service } = setup();
    const summary = await service.create({ agentId: "a1" });
    expect(conversations.create).toHaveBeenCalledWith({
      agentId: "a1",
      userId: "u1",
    });
    expect(summary).toEqual({
      id: "c1",
      agentId: "a1",
      agentName: "Agente",
      title: null,
      lastMessagePreview: null,
      updatedAt: date.toISOString(),
    });
  });

  it("getMessages dá 404 para conversa de outro usuário", async () => {
    const { conversations, messages, service } = setup();
    conversations.findForUser.mockResolvedValue(null);
    await expect(service.getMessages("c1")).rejects.toThrow(NotFoundException);
    expect(conversations.findForUser).toHaveBeenCalledWith("c1", "u1");
    expect(messages.listByConversation).not.toHaveBeenCalled();
  });

  it("getMessages põe o status da coluna em metadata.status", async () => {
    const { messages, service } = setup();
    messages.listByConversation.mockResolvedValue([
      {
        id: "m1",
        conversationId: "c1",
        role: "assistant",
        parts: [{ type: "text", text: "oi" }],
        metadata: { model: "groq:x" },
        status: "interrompida",
        createdAt: date,
      },
    ]);
    const result = await service.getMessages("c1");
    expect(result).toEqual([
      {
        id: "m1",
        role: "assistant",
        parts: [{ type: "text", text: "oi" }],
        metadata: { model: "groq:x", status: "interrompida" },
      },
    ]);
  });

  it("list monta o resumo", async () => {
    const { service } = setup();
    expect(await service.list()).toEqual([
      {
        id: "c1",
        agentId: "a1",
        agentName: "Agente",
        title: "Oi",
        lastMessagePreview: "olá mundo",
        updatedAt: date.toISOString(),
      },
    ]);
  });
});
