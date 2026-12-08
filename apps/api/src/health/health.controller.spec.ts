import { healthResponseSchema } from "@central-agentes/contracts";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../prisma/prisma.service.js";
import { HealthController } from "./health.controller.js";

const controllerWith = (queryRaw: () => Promise<unknown>) =>
  new HealthController({ $queryRaw: queryRaw } as unknown as PrismaService);

describe("HealthController", () => {
  it("responde no formato do healthResponseSchema quando o banco responde", async () => {
    const body = await controllerWith(
      vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    ).check();
    expect(healthResponseSchema.parse(body)).toEqual({ status: "ok" });
  });

  it("rejeita quando o banco falha", async () => {
    const failing = vi.fn().mockRejectedValue(new Error("db down"));
    await expect(controllerWith(failing).check()).rejects.toThrow("db down");
  });
});
