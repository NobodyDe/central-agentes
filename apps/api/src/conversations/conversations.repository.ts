import { Injectable } from "@nestjs/common";
import type { Agent, Conversation, Message } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

export type ConversationWithLastMessage = Conversation & {
  agent: { name: string };
  messages: Message[];
};

@Injectable()
export class ConversationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByUser(userId: string): Promise<ConversationWithLastMessage[]> {
    return this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      include: {
        agent: { select: { name: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
  }

  create(data: { agentId: string; userId: string }): Promise<Conversation> {
    return this.prisma.conversation.create({ data });
  }

  findForUser(
    id: string,
    userId: string,
  ): Promise<(Conversation & { agent: Agent }) | null> {
    return this.prisma.conversation.findFirst({
      where: { id, userId },
      include: { agent: true },
    });
  }

  async setTitleIfEmpty(id: string, title: string): Promise<void> {
    await this.prisma.conversation.updateMany({
      where: { id, title: null },
      data: { title },
    });
  }
}
