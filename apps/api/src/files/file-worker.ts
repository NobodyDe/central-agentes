import { Worker } from "node:worker_threads";
import {
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";

let active = 0;
export async function runFileWorker<Result>(
  script: URL,
  job: unknown,
  signal?: AbortSignal,
): Promise<Result> {
  signal?.throwIfAborted();
  if (active >= 2)
    throw new ServiceUnavailableException(
      "Dois arquivos em processamento. Tente novamente em instantes.",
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
        () => fail("O processamento do arquivo excedeu 10 segundos."),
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
        fail("Não foi possível processar o arquivo no worker."),
      );
      worker.once("exit", () => fail("Processamento do arquivo interrompido."));
    });
  } finally {
    stop();
    await worker.terminate();
    active--;
  }
}
