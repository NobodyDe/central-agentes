import { Worker } from "node:worker_threads";
import {
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Job, Snapshot, Written } from "./model.js";

let active = 0;
export async function runWorkbook<J extends Job>(
  job: J,
  signal?: AbortSignal,
): Promise<J extends { kind: "inspect" } ? Snapshot : Written> {
  signal?.throwIfAborted();
  if (active >= 2)
    throw new ServiceUnavailableException(
      "Duas planilhas em processamento. Tente novamente em instantes.",
    );
  const script = new URL(
    import.meta.url.endsWith(".ts") ? "./worker.ts" : "./worker.js",
    import.meta.url,
  );
  const worker = new Worker(script, {
    workerData: job,
    resourceLimits: { maxOldGenerationSizeMb: 384 },
  });
  active++;
  let stop: () => void = () => {};
  try {
    return await new Promise((resolve, reject) => {
      const fail = (message: string) =>
        reject(new BadRequestException(message));
      const abort = () => reject(signal?.reason);
      const timer = setTimeout(
        () => fail("O processamento do XLSX excedeu 10 segundos."),
        10000,
      );
      stop = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
      };
      signal?.addEventListener("abort", abort, { once: true });
      worker.once("message", ({ result, error }) =>
        error ? fail(error) : resolve(result),
      );
      worker.once("error", () =>
        fail("Não foi possível processar a planilha no worker."),
      );
      worker.once("exit", () => fail("Processamento de XLSX interrompido."));
    });
  } finally {
    stop();
    await worker.terminate();
    active--;
  }
}
