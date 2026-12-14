import { runFileWorker } from "../file-worker.js";
import type { Job, Snapshot, Written } from "./model.js";
export function runWorkbook<J extends Job>(job: J, signal?: AbortSignal) {
  const script = new URL(
    import.meta.url.endsWith(".ts") ? "./worker.ts" : "./worker.js",
    import.meta.url,
  );
  return runFileWorker<J extends { kind: "inspect" } ? Snapshot : Written>(
    script,
    job,
    signal,
  );
}
