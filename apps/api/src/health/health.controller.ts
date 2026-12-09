import type { HealthResponse } from "@central-agentes/contracts";
import { Controller, Get } from "@nestjs/common";
import { HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly service: HealthService) {}

  @Get()
  check(): Promise<HealthResponse> {
    return this.service.check();
  }
}
