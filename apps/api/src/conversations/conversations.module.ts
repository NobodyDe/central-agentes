import { Module } from "@nestjs/common";
import { AgentsModule } from "../agents/agents.module.js";
import { LlmModule } from "../llm/llm.module.js";
import { UsersModule } from "../users/users.module.js";
import { ConversationsController } from "./conversations.controller.js";
import { ConversationsRepository } from "./conversations.repository.js";
import { ConversationsService } from "./conversations.service.js";
import { MessagesRepository } from "./messages.repository.js";

@Module({
  imports: [AgentsModule, UsersModule, LlmModule],
  controllers: [ConversationsController],
  providers: [
    ConversationsService,
    ConversationsRepository,
    MessagesRepository,
  ],
})
export class ConversationsModule {}
