import { type ChatFile, MAX_FILE_BYTES } from "@central-agentes/contracts";
import {
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

export type StoredFile = ChatFile & {
  bytes: Uint8Array<ArrayBuffer>;
  sourceId?: string;
};
export async function insertFile(
  tx: Prisma.TransactionClient,
  userId: string,
  conversationId: string,
  file: StoredFile,
  messageId?: string,
) {
  // Serializa a verificação da cota entre envios simultâneos.
  const owned = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM conversations WHERE id = ${conversationId} AND user_id = ${userId} FOR UPDATE`;
  if (!owned.length) throw new NotFoundException("Conversa não encontrada.");
  const { _sum } = await tx.conversationFile.aggregate({
    where: { conversationId },
    _sum: { size: true },
  });
  if ((_sum.size ?? 0) + file.size > 10 * MAX_FILE_BYTES)
    throw new PayloadTooLargeException("Limite de 50 MiB por conversa.");
  return tx.conversationFile.create({
    data: { ...file, conversationId, messageId },
    select: { id: true, name: true, size: true },
  });
}

@Injectable()
export class FilesRepository {
  constructor(private readonly prisma: PrismaService) {}
  cleanup() {
    return this.prisma.conversationFile.deleteMany({
      where: {
        messageId: null,
        createdAt: { lt: new Date(Date.now() - 86400000) },
      },
    });
  }
  save(userId: string, conversationId: string, file: StoredFile) {
    return this.prisma.$transaction((tx) =>
      insertFile(tx, userId, conversationId, file),
    );
  }
  find(userId: string, conversationId: string, id: string) {
    return this.prisma.conversationFile.findFirst({
      where: { id, conversationId, conversation: { userId } },
    });
  }
  discard(userId: string, conversationId: string, id: string) {
    return this.prisma.conversationFile.deleteMany({
      where: { id, conversationId, conversation: { userId }, messageId: null },
    });
  }
}
