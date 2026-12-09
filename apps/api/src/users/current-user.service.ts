import { Injectable, type OnModuleInit } from "@nestjs/common";
import { UsersRepository } from "./users.repository.js";

const TEST_USER = { email: "teste@central.local", name: "Usuário de teste" };

@Injectable()
export class CurrentUserService implements OnModuleInit {
  private id: string | undefined;

  constructor(private readonly repository: UsersRepository) {}

  async onModuleInit(): Promise<void> {
    const user = await this.repository.upsertByEmail(TEST_USER);
    this.id = user.id;
  }

  userId(): string {
    if (this.id === undefined) {
      throw new Error("Usuário atual ainda não carregado");
    }
    return this.id;
  }
}
