import { parentPort, workerData } from "node:worker_threads";
import { type Job, PdfError } from "./model.ts";
import { readDocument } from "./reader.ts";
import { create, edit } from "./writer.ts";

async function processPdf(job: Job) {
  switch (job.kind) {
    case "inspect":
      return readDocument(job.bytes, undefined, true);
    case "read":
      return readDocument(job.bytes, job.pages);
    case "create":
      return create(job.input, job.source);
    case "edit":
      return edit(job.bytes, job.input);
  }
}
try {
  const result = await processPdf(workerData);
  parentPort?.postMessage({ result });
} catch (error) {
  parentPort?.postMessage({
    error:
      error instanceof PdfError
        ? error.message
        : "Não foi possível processar este PDF. Confira se o arquivo está íntegro.",
  });
}
