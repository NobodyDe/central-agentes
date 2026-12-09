import { describe, expect, it, vi } from "vitest";
import { CurrentUserService } from "./current-user.service.js";
import type { UsersRepository } from "./users.repository.js";

const serviceWith = (upsertByEmail: UsersRepository["upsertByEmail"]) =>
  new CurrentUserService({ upsertByEmail } as unknown as UsersRepository);

describe("CurrentUserService", () => {
  it("cria ou acha o usuário de teste ao iniciar", async () => {
    const upsertByEmail = vi.fn().mockResolvedValue({ id: "u1" });
    const service = serviceWith(upsertByEmail);

    await service.onModuleInit();

    expect(upsertByEmail).toHaveBeenCalledWith({
      email: "teste@central.local",
      name: "Usuário de teste",
    });
    expect(service.userId()).toBe("u1");
  });

  it("lança antes de iniciar", () => {
    const service = serviceWith(vi.fn());
    expect(() => service.userId()).toThrow("Usuário atual ainda não carregado");
  });
});
