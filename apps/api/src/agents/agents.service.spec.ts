import { agentSchema } from "@central-agentes/contracts";
import {
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { LlmService } from "../llm/llm.service.js";
import type { CurrentUserService } from "../users/current-user.service.js";
import type { AgentsRepository, AgentWithUsage } from "./agents.repository.js";
import { AgentsService } from "./agents.service.js";

const row = (over: Partial<AgentWithUsage> = {}): AgentWithUsage => ({
  id: "a1",
  ownerId: "u1",
  name: "Agente",
  description: null,
  instructions: null,
  avatarUrl: null,
  department: null,
  modelId: "groq:m",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  _count: { llmCalls: 0 },
  ...over,
});

const setup = (available = true) => {
  const repo = {
    listByOwner: vi.fn().mockResolvedValue([row()]),
    findById: vi.fn().mockResolvedValue(row()),
    create: vi.fn().mockImplementation(async (d) => row(d)),
    update: vi.fn().mockImplementation(async (_id, d) => row(d)),
  };
  const llm = { isAvailable: vi.fn().mockReturnValue(available) };
  const user = { userId: () => "u1" };
  const service = new AgentsService(
    repo as unknown as AgentsRepository,
    llm as unknown as LlmService,
    user as unknown as CurrentUserService,
  );
  return { repo, llm, service };
};

describe("AgentsService", () => {
  it("create rejeita modelo indisponível sem gravar", async () => {
    const { repo, service } = setup(false);
    await expect(
      service.create({ name: "X", modelId: "groq:m" }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("create grava com dono atual e campos opcionais normalizados como null", async () => {
    const { repo, service } = setup();
    await service.create({ name: "X", modelId: "groq:m" });
    await service.create({
      name: "X",
      description: "",
      instructions: "  ",
      avatarUrl: "",
      department: null,
      modelId: "groq:m",
    });
    for (const call of repo.create.mock.calls) {
      expect(call[0]).toEqual({
        ownerId: "u1",
        name: "X",
        description: null,
        instructions: null,
        avatarUrl: null,
        department: null,
        modelId: "groq:m",
      });
    }
    expect(repo.create).toHaveBeenCalledTimes(2);
  });

  it("create persiste avatarUrl e department quando informados", async () => {
    const { repo, service } = setup();
    const created = await service.create({
      name: "Bot Vendas",
      avatarUrl: "/assets/agents/raposa.png",
      department: "comercial",
      modelId: "groq:m",
    });
    expect(repo.create).toHaveBeenCalledWith({
      ownerId: "u1",
      name: "Bot Vendas",
      description: null,
      instructions: null,
      avatarUrl: "/assets/agents/raposa.png",
      department: "comercial",
      modelId: "groq:m",
    });
    expect(created.avatarUrl).toBe("/assets/agents/raposa.png");
    expect(created.department).toBe("comercial");
  });

  it("get dá 404 para agente de outro dono", async () => {
    const { repo, service } = setup();
    repo.findById.mockResolvedValue(row({ ownerId: "outro" }));
    await expect(service.get("a1")).rejects.toThrow(NotFoundException);
  });

  it("update só valida o modelo quando ele vem e permite limpar diretoria/avatar", async () => {
    const { repo, llm, service } = setup();
    await service.update("a1", { name: "X", department: null, avatarUrl: "" });
    expect(llm.isAvailable).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith("a1", {
      name: "X",
      department: null,
      avatarUrl: null,
    });
    await service.update("a1", { modelId: "groq:m" });
    expect(llm.isAvailable).toHaveBeenCalledWith("groq:m");
  });

  it("list devolve datas ISO e usageCount vindo de llmCalls", async () => {
    const { repo, service } = setup();
    repo.listByOwner.mockResolvedValue([
      row({
        avatarUrl: "/assets/agents/1.png",
        department: "projetos",
        _count: { llmCalls: 42 },
      }),
    ]);
    const [agent] = await service.list();
    expect(agentSchema.safeParse(agent).success).toBe(true);
    expect(agent?.usageCount).toBe(42);
  });
});
