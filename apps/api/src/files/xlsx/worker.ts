import { parentPort, workerData } from "node:worker_threads";
import { WorkbookError } from "./model.ts";
import { processWorkbook } from "./workbook.ts";

try {
  const result = await processWorkbook(workerData);
  parentPort?.postMessage({ result });
} catch (e) {
  parentPort?.postMessage({
    error:
      e instanceof WorkbookError
        ? e.message
        : "XLSX inválido ou incompatível. Confira o arquivo e a proteção por senha.",
  });
}
