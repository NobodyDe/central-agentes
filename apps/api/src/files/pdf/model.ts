import type { PdfEdit, PdfReport } from "@central-agentes/contracts";

export class PdfError extends Error {}
export function ensure(value: unknown, reason: string): asserts value {
  if (!value) throw new PdfError(reason);
}
export type PdfInfo = { count: number; restriction?: string };
export type Page = {
  number: number;
  text: string;
  geometry: string;
  failed?: boolean;
  cut?: boolean;
  columns?: boolean;
};
export type Reading = PdfInfo & { pages: Page[]; truncated: boolean };
export type Generated = {
  bytes: Uint8Array<ArrayBuffer>;
  count: number;
  order?: number[];
};
export type Job =
  | { kind: "inspect"; bytes: Uint8Array }
  | { kind: "read"; bytes: Uint8Array; pages?: string }
  | { kind: "edit"; bytes: Uint8Array; input: PdfEdit }
  | { kind: "create"; input: PdfReport; source?: string };

export function selection(
  count: number,
  spec?: string,
  operation?: PdfEdit["operation"],
) {
  const all = Array.from({ length: count }, (_, i) => i + 1);
  if (spec === undefined) return all;
  const requested = new Set<number>();
  for (const token of spec.split(",")) {
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(token.trim());
    ensure(match, "Use páginas como 2,4-6.");
    const start = Number(match[1]),
      end = Number(match[2] ?? match[1]);
    ensure(
      start >= 1 && start <= end && end <= count,
      `Use páginas entre 1 e ${count} em intervalos crescentes.`,
    );
    for (let n = start; n <= end; n++) {
      ensure(!requested.has(n), "Não repita páginas.");
      requested.add(n);
    }
  }
  if (operation === "reorder")
    ensure(
      requested.size === count,
      "Para reordenar, indique todas as páginas uma vez.",
    );
  const result =
    operation === "remove"
      ? all.filter((n) => !requested.has(n))
      : [...requested];
  ensure(result.length, "A cópia precisa manter ao menos uma página.");
  return result;
}
