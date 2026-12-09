import {
  type ChatRequest,
  chatRequestSchema,
} from "@central-agentes/contracts";
import { Body, Controller, Param, Post, Res } from "@nestjs/common";
import { pipeUIMessageStreamToResponse } from "ai";
import type { Response } from "express";
import { ChatService } from "./chat.service.js";

@Controller("conversations")
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post(":id/chat")
  async reply(
    @Param("id") id: string,
    @Body({ schema: chatRequestSchema }) request: ChatRequest,
    @Res() res: Response,
  ): Promise<void> {
    const abort = new AbortController();
    res.on("close", () => {
      if (!res.writableFinished) abort.abort();
    });
    const stream = await this.chat.reply(id, request, abort.signal);
    await pipeUIMessageStreamToResponse({ response: res, stream });
  }
}
