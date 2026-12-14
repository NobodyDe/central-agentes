import { Module } from "@nestjs/common";
import { AgentsModule } from "../agents/agents.module.js";
import { FilesModule } from "../files/files.module.js";
import { LlmModule } from "../llm/llm.module.js";
import { UsersModule } from "../users/users.module.js";
import { WebSearchModule } from "../web-search/web-search.module.js";
import { ChatController } from "./chat.controller.js";
import { ChatService } from "./chat.service.js";
import { ConversationsController } from "./conversations.controller.js";
import { ConversationsRepository } from "./conversations.repository.js";
import { ConversationsService } from "./conversations.service.js";
import { LlmCallsRepository } from "./llm-calls.repository.js";
import { MessagesRepository } from "./messages.repository.js";

@Module({
  imports: [AgentsModule, UsersModule, LlmModule, WebSearchModule, FilesModule],
  controllers: [ConversationsController, ChatController],
  providers: [
    ConversationsService,
    ChatService,
    ConversationsRepository,
    MessagesRepository,
    LlmCallsRepository,
  ],
})
export class ConversationsModule {}
