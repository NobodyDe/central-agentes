import {
  type ChatFile,
  messageMetadataSchema,
} from "@central-agentes/contracts";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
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

  async lastPdfPage(
    conversationId: string,
    userId: string,
    fileId: string,
    at: Date,
  ) {
    const row = await this.prisma.message.findFirst({
      where: {
        conversationId,
        conversation: { userId },
        role: "assistant",
        status: "completa",
        createdAt: { lte: at },
        AND: [
          { metadata: { path: ["consulted", "file", "id"], equals: fileId } },
          { metadata: { path: ["consulted", "lastPage"], gt: 0 } },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    });
    return messageMetadataSchema.safeParse(row?.metadata).data?.consulted
      ?.lastPage;
  }

  async lastSheet(
    conversationId: string,
    userId: string,
    fileId: string,
    at: Date,
  ) {
    const row = await this.prisma.message.findFirst({
      where: {
        conversationId,
        conversation: { userId },
        role: "assistant",
        status: "completa",
        createdAt: { lte: at },
        AND: [
          { metadata: { path: ["consulted", "file", "id"], equals: fileId } },
          { metadata: { path: ["consulted", "sheet"], string_contains: "" } },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    });
    return messageMetadataSchema.safeParse(row?.metadata).data?.consulted
      ?.sheet;
  }

  // A seleção explícita pode reutilizar um arquivo de outra mensagem.
  recentFiles(conversationId: string, userId: string, at: Date) {
    return this.prisma.$queryRaw<
      (ChatFile & { generated: boolean; selected: boolean })[]
    >`
      SELECT f.id, f.name, f.size, original.role = 'assistant' AS generated,
             bool_or(m.role = 'user') AS selected
      FROM messages m
      JOIN conversations c ON c.id=m.conversation_id
      JOIN conversation_files f ON f.id=(m.metadata->'file'->>'id') AND f.conversation_id=c.id
      JOIN messages original ON original.id=f.message_id AND original.conversation_id=c.id
      WHERE c.id=${conversationId} AND c.user_id=${userId} AND m.created_at<=${at}
      GROUP BY f.id, original.role
      ORDER BY max(m.created_at) FILTER (WHERE m.role='user') DESC NULLS LAST, max(m.created_at) DESC, f.id
      LIMIT 6`;
  }

  async previousSource(conversationId: string, after: Date) {
    const reply = await this.prisma.message.findFirst({
      where: { conversationId, role: "assistant", createdAt: { gt: after } },
      select: { metadata: true },
      orderBy: { createdAt: "asc" },
    });
    return messageMetadataSchema.safeParse(reply?.metadata).data?.consulted
      ?.file.id;
  }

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
    file?: ChatFile;
    skipFiles?: boolean;
  }): Promise<Message> {
    const { skipFiles, ...input } = data;
    if (input.file) {
      const { file, ...message } = input;
      return this.prisma.$transaction(async (tx) => {
        const where = { id: file.id, conversationId: data.conversationId };
        const found = await tx.conversationFile.findFirst({
          where,
          select: { messageId: true },
        });
        if (!found) throw new NotFoundException("Arquivo indisponível.");
        const row = await tx.message.create({
          data: { ...message, metadata: { file } },
        });
        if (!found.messageId) {
          const linked = await tx.conversationFile.updateMany({
            where: { ...where, messageId: null },
            data: { messageId: data.id },
          });
          if (!linked.count) throw new ConflictException("Anexo já utilizado.");
        }
        return row;
      });
    }
    return this.prisma.message.create({
      data: { ...input, ...(skipFiles && { metadata: { skipFiles: true } }) },
    });
  }

  async deleteAssistantAfter(
    conversationId: string,
    after: Date,
  ): Promise<number> {
    const later = await this.prisma.message.findFirst({
      where: { conversationId, role: "user", createdAt: { gt: after } },
    });
    if (later)
      throw new ConflictException("Só é possível refazer a última pergunta.");
    const result = await this.prisma.message.deleteMany({
      where: { conversationId, role: "assistant", createdAt: { gt: after } },
    });
    return result.count;
  }
}
