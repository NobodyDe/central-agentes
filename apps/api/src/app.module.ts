import { Module } from "@nestjs/common";
import { AgentsModule } from "./agents/agents.module.js";
import { ConversationsModule } from "./conversations/conversations.module.js";
import { HealthModule } from "./health/health.module.js";
import { LlmModule } from "./llm/llm.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { UsersModule } from "./users/users.module.js";

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    UsersModule,
    LlmModule,
    AgentsModule,
    ConversationsModule,
  ],
})
export class AppModule {}
