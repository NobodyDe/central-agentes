import type { ModelOption } from "@central-agentes/contracts";
import { Controller, Get } from "@nestjs/common";
import { LlmService } from "./llm.service.js";

@Controller("models")
export class ModelsController {
  constructor(private readonly llm: LlmService) {}

  @Get()
  list(): ModelOption[] {
    return this.llm.listModels();
  }
}
