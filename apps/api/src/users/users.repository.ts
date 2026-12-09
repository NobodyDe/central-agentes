import { Injectable } from "@nestjs/common";
import type { User } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsertByEmail(data: { email: string; name: string }): Promise<User> {
    return this.prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: data,
    });
  }
}
