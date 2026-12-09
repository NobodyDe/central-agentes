import { healthResponseSchema } from "@central-agentes/contracts";
import { describe, expect, it, vi } from "vitest";
import type { HealthRepository } from "./health.repository.js";
import { HealthService } from "./health.service.js";

const serviceWith = (ping: () => Promise<void>) =>
  new HealthService({ ping } as unknown as HealthRepository);

describe("HealthService", () => {
  it("responde no formato do healthResponseSchema quando o banco responde", async () => {
    const body = await serviceWith(
      vi.fn().mockResolvedValue(undefined),
    ).check();
    expect(healthResponseSchema.parse(body)).toEqual({ status: "ok" });
  });

  it("rejeita quando o banco falha", async () => {
    const failing = vi.fn().mockRejectedValue(new Error("db down"));
    await expect(serviceWith(failing).check()).rejects.toThrow("db down");
  });
});
