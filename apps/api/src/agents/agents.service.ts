import type {
  Agent,
  CreateAgentInput,
  UpdateAgentInput,
} from "@central-agentes/contracts";
import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { Agent as DbAgent } from "@prisma/client";
import { LlmService } from "../llm/llm.service.js";
import { CurrentUserService } from "../users/current-user.service.js";
import { AgentsRepository } from "./agents.repository.js";

const toAgent = (row: DbAgent): Agent => ({
  id: row.id,
  name: row.name,
  description: row.description,
  modelId: row.modelId,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const emptyToNull = (value: string | undefined): string | null =>
  value === undefined || value === "" ? null : value;

@Injectable()
export class AgentsService {
  constructor(
    private readonly repository: AgentsRepository,
    private readonly llm: LlmService,
    private readonly currentUser: CurrentUserService,
  ) {}

  async list(): Promise<Agent[]> {
    const rows = await this.repository.listByOwner(this.currentUser.userId());
    return rows.map(toAgent);
  }

  async get(id: string): Promise<Agent> {
    return toAgent(await this.findOwned(id));
  }

  async create(input: CreateAgentInput): Promise<Agent> {
    this.assertModelAvailable(input.modelId);
    const row = await this.repository.create({
      name: input.name,
      description: emptyToNull(input.description),
      modelId: input.modelId,
      ownerId: this.currentUser.userId(),
    });
    return toAgent(row);
  }

  async update(id: string, input: UpdateAgentInput): Promise<Agent> {
    await this.findOwned(id);
    if (input.modelId !== undefined) {
      this.assertModelAvailable(input.modelId);
    }
    const row = await this.repository.update(id, {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.description !== undefined && {
        description: emptyToNull(input.description),
      }),
      ...(input.modelId !== undefined && { modelId: input.modelId }),
    });
    return toAgent(row);
  }

  private async findOwned(id: string): Promise<DbAgent> {
    const row = await this.repository.findById(id);
    if (row === null || row.ownerId !== this.currentUser.userId()) {
      throw new NotFoundException("Agente não encontrado.");
    }
    return row;
  }

  private assertModelAvailable(modelId: string): void {
    if (!this.llm.isAvailable(modelId)) {
      throw new UnprocessableEntityException(
        `Modelo indisponível: ${modelId}.`,
      );
    }
  }
}
