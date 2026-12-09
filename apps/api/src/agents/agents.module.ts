import { Module } from "@nestjs/common";
import { LlmModule } from "../llm/llm.module.js";
import { UsersModule } from "../users/users.module.js";
import { AgentsController } from "./agents.controller.js";
import { AgentsRepository } from "./agents.repository.js";
import { AgentsService } from "./agents.service.js";

@Module({
  imports: [LlmModule, UsersModule],
  controllers: [AgentsController],
  providers: [AgentsService, AgentsRepository],
  exports: [AgentsService],
})
export class AgentsModule {}
