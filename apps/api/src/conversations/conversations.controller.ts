import {
  type ChatMessage,
  type ConversationSummary,
  type CreateConversationInput,
  createConversationSchema,
} from "@central-agentes/contracts";
import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ConversationsService } from "./conversations.service.js";

@Controller("conversations")
export class ConversationsController {
  constructor(private readonly service: ConversationsService) {}

  @Get()
  list(): Promise<ConversationSummary[]> {
    return this.service.list();
  }

  @Post()
  create(
    @Body({ schema: createConversationSchema }) input: CreateConversationInput,
  ): Promise<ConversationSummary> {
    return this.service.create(input);
  }

  @Get(":id/messages")
  messages(@Param("id") id: string): Promise<ChatMessage[]> {
    return this.service.getMessages(id);
  }
}
