import { Module } from "@nestjs/common";
import { LlmService } from "./llm.service.js";
import { ModelsController } from "./models.controller.js";
import { PROVIDER_KEYS, readProviderKeys } from "./provider-keys.js";

@Module({
  controllers: [ModelsController],
  providers: [
    { provide: PROVIDER_KEYS, useFactory: () => readProviderKeys(process.env) },
    LlmService,
  ],
  exports: [LlmService],
})
export class LlmModule {}
