import { Injectable } from "@nestjs/common";
import type { AgentDepartment, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

const AGENT_USAGE_INCLUDE = {
  _count: { select: { llmCalls: true } },
} as const satisfies Prisma.AgentInclude;

export type AgentWithUsage = Prisma.AgentGetPayload<{
  include: typeof AGENT_USAGE_INCLUDE;
}>;

@Injectable()
export class AgentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByOwner(ownerId: string): Promise<AgentWithUsage[]> {
    return this.prisma.agent.findMany({
      where: { ownerId },
      include: AGENT_USAGE_INCLUDE,
      orderBy: [{ llmCalls: { _count: "desc" } }, { createdAt: "desc" }],
    });
  }

  findById(id: string): Promise<AgentWithUsage | null> {
    return this.prisma.agent.findUnique({
      where: { id },
      include: AGENT_USAGE_INCLUDE,
    });
  }

  create(data: {
    name: string;
    description: string | null;
    instructions: string | null;
    avatarUrl: string | null;
    department: AgentDepartment | null;
    modelId: string;
    ownerId: string;
  }): Promise<AgentWithUsage> {
    return this.prisma.agent.create({
      data,
      include: AGENT_USAGE_INCLUDE,
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      instructions?: string | null;
      avatarUrl?: string | null;
      department?: AgentDepartment | null;
      modelId?: string;
    },
  ): Promise<AgentWithUsage> {
    return this.prisma.agent.update({
      where: { id },
      data,
      include: AGENT_USAGE_INCLUDE,
    });
  }
}
