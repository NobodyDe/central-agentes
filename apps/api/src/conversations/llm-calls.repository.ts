import { Injectable } from "@nestjs/common";
import type { LlmCallStatus, MessageStatus, Prisma } from "@prisma/client";
import { insertFile, type StoredFile } from "../files/files.repository.js";
import { PrismaService } from "../prisma/prisma.service.js";

export type RecordLlmCallInput = {
  conversationId: string;
  userId: string;
  agentId: string;
  provider: string;
  model: string;
  status: LlmCallStatus;
  errorCode: string | null;
  usage: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    reasoningTokens?: number;
    cachedInputTokens?: number;
  } | null;
  finishReason: string | null;
  durationMs: number;
  reply: {
    file?: StoredFile;
    id: string;
    parts: Prisma.InputJsonValue;
    metadata: Prisma.InputJsonValue;
    status: MessageStatus;
  } | null;
};

@Injectable()
export class LlmCallsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordLlmCallInput): Promise<void> {
    const { reply, usage } = input;
    await this.prisma.$transaction(async (tx) => {
      if (reply !== null) {
        await tx.message.create({
          data: {
            id: reply.id,
            conversationId: input.conversationId,
            role: "assistant",
            parts: reply.parts,
            metadata: reply.metadata,
            status: reply.status,
          },
        });
      }
      if (reply?.file)
        await insertFile(
          tx,
          input.userId,
          input.conversationId,
          reply.file,
          reply.id,
        );
      await tx.llmCall.create({
        data: {
          conversationId: input.conversationId,
          messageId: reply?.id ?? null,
          userId: input.userId,
          agentId: input.agentId,
          provider: input.provider,
          model: input.model,
          status: input.status,
          errorCode: input.errorCode,
          inputTokens: usage?.inputTokens ?? null,
          outputTokens: usage?.outputTokens ?? null,
          totalTokens: usage?.totalTokens ?? null,
          reasoningTokens: usage?.reasoningTokens ?? null,
          cachedInputTokens: usage?.cachedInputTokens ?? null,
          finishReason: input.finishReason,
          durationMs: input.durationMs,
        },
      });
      await tx.conversation.update({
        where: { id: input.conversationId },
        data: { updatedAt: new Date() },
      });
    });
  }
}
