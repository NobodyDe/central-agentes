import type { PdfEdit, PdfReport } from "@central-agentes/contracts";
import { BadRequestException, Injectable } from "@nestjs/common";
import { runFileWorker } from "../file-worker.js";
import type { Generated, Job, PdfInfo, Reading } from "./model.js";

function execute<T>(job: Job, signal?: AbortSignal) {
  const worker = new URL(
    import.meta.url.endsWith(".ts") ? "./worker.ts" : "./worker.js",
    import.meta.url,
  );
  return runFileWorker<T>(worker, job, signal);
}
export function pdfName(name: string) {
  if (
    !/^[^/\\:*?"<>|]+\.pdf$/i.test(name) ||
    name.length > 150 ||
    /\p{Cc}/u.test(name)
  )
    throw new BadRequestException("Nome de PDF inválido.");
  return name;
}
@Injectable()
export class PdfService {
  inspect(name: string, bytes: Uint8Array, signal?: AbortSignal) {
    pdfName(name);
    return execute<PdfInfo>({ kind: "inspect", bytes }, signal);
  }
  read(bytes: Uint8Array, pages?: string, signal?: AbortSignal) {
    return execute<Reading>({ kind: "read", bytes, pages }, signal);
  }
  create(input: PdfReport, source?: string, signal?: AbortSignal) {
    return execute<Generated>({ kind: "create", input, source }, signal);
  }
  edit(bytes: Uint8Array, input: PdfEdit, signal?: AbortSignal) {
    return execute<Generated>({ kind: "edit", bytes, input }, signal);
  }
}
