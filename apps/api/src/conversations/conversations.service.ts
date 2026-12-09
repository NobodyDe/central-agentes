import type {
  ChatMessage,
  ConversationSummary,
  CreateConversationInput,
} from "@central-agentes/contracts";
import { Injectable, NotFoundException } from "@nestjs/common";
import type { Message } from "@prisma/client";
import { AgentsService } from "../agents/agents.service.js";
import { CurrentUserService } from "../users/current-user.service.js";
import {
  ConversationsRepository,
  type ConversationWithLastMessage,
} from "./conversations.repository.js";
import { previewOf } from "./message-text.js";
import { MessagesRepository } from "./messages.repository.js";

const toSummary = (row: ConversationWithLastMessage): ConversationSummary => ({
  id: row.id,
  agentId: row.agentId,
  agentName: row.agent.name,
  title: row.title,
  lastMessagePreview: previewOf(row.messages[0]?.parts),
  updatedAt: row.updatedAt.toISOString(),
});

const toChatMessage = (row: Message): ChatMessage => {
  const metadata =
    typeof row.metadata === "object" &&
    row.metadata !== null &&
    !Array.isArray(row.metadata)
      ? row.metadata
      : {};
  return {
    id: row.id,
    role: row.role,
    parts: row.parts as ChatMessage["parts"],
    metadata: { ...metadata, status: row.status },
  };
};

@Injectable()
export class ConversationsService {
  constructor(
    private readonly conversations: ConversationsRepository,
    private readonly messages: MessagesRepository,
    private readonly agents: AgentsService,
    private readonly currentUser: CurrentUserService,
  ) {}

  async list(): Promise<ConversationSummary[]> {
    const rows = await this.conversations.listByUser(this.currentUser.userId());
    return rows.map(toSummary);
  }

  async create(input: CreateConversationInput): Promise<ConversationSummary> {
    const agent = await this.agents.get(input.agentId);
    const row = await this.conversations.create({
      agentId: agent.id,
      userId: this.currentUser.userId(),
    });
    return {
      id: row.id,
      agentId: row.agentId,
      agentName: agent.name,
      title: null,
      lastMessagePreview: null,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async getMessages(id: string): Promise<ChatMessage[]> {
    const conversation = await this.conversations.findForUser(
      id,
      this.currentUser.userId(),
    );
    if (conversation === null) {
      throw new NotFoundException("Conversa não encontrada.");
    }
    const rows = await this.messages.listByConversation(id);
    return rows.map(toChatMessage);
  }
}
