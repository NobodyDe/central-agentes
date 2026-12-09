import { Injectable } from "@nestjs/common";
import type {
  Message,
  MessageRole,
  MessageStatus,
  Prisma,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByConversation(conversationId: string): Promise<Message[]> {
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });
  }

  async listLatest(
    conversationId: string,
    options: { limit: number; excludeStatuses: MessageStatus[] },
  ): Promise<Message[]> {
    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        status: { notIn: options.excludeStatuses },
      },
      orderBy: { createdAt: "desc" },
      take: options.limit,
    });
    return rows.reverse();
  }

  findById(id: string): Promise<Message | null> {
    return this.prisma.message.findUnique({ where: { id } });
  }

  create(data: {
    id: string;
    conversationId: string;
    role: MessageRole;
    parts: Prisma.InputJsonValue;
    status: MessageStatus;
  }): Promise<Message> {
    return this.prisma.message.create({ data });
  }

  async deleteAssistantAfter(
    conversationId: string,
    after: Date,
  ): Promise<number> {
    const result = await this.prisma.message.deleteMany({
      where: { conversationId, role: "assistant", createdAt: { gt: after } },
    });
    return result.count;
  }
}
