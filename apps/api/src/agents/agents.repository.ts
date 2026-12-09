import { Injectable } from "@nestjs/common";
import type { Agent } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class AgentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByOwner(ownerId: string): Promise<Agent[]> {
    return this.prisma.agent.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
    });
  }

  findById(id: string): Promise<Agent | null> {
    return this.prisma.agent.findUnique({ where: { id } });
  }

  create(data: {
    name: string;
    description: string | null;
    modelId: string;
    ownerId: string;
  }): Promise<Agent> {
    return this.prisma.agent.create({ data });
  }

  update(
    id: string,
    data: { name?: string; description?: string | null; modelId?: string },
  ): Promise<Agent> {
    return this.prisma.agent.update({ where: { id }, data });
  }
}
