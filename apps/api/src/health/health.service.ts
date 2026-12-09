import type { HealthResponse } from "@central-agentes/contracts";
import { Injectable } from "@nestjs/common";
import { HealthRepository } from "./health.repository.js";

@Injectable()
export class HealthService {
  constructor(private readonly repository: HealthRepository) {}

  async check(): Promise<HealthResponse> {
    await this.repository.ping();
    return { status: "ok" };
  }
}
