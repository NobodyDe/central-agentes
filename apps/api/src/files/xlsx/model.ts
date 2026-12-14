import type { WorkbookEdit, WorkbookSheet } from "@central-agentes/contracts";
export const MAX_CELLS = 50000;
export class WorkbookError extends Error {}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new WorkbookError(message);
}
export function address(row: number, col: number) {
  let letters = "";
  while (col > 0) {
    col--;
    letters = String.fromCharCode(65 + (col % 26)) + letters;
    col = Math.floor(col / 26);
  }
  return letters + row;
}
export function point(value: string) {
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/i.exec(value);
  check(match, "Endereço de célula inválido. Use A1.");
  const col = [...match[1].toUpperCase()].reduce(
    (acc, c) => acc * 26 + c.charCodeAt(0) - 64,
    0,
  );
  const row = Number(match[2]);
  check(col <= 16384 && row <= 1048576, "Célula fora dos limites do Excel.");
  return { row, col };
}
export function bounds(value: string) {
  const [first, last = first, ...extra] = value.split(":");
  const a = point(first),
    b = point(last);
  check(
    !extra.length && a.row <= b.row && a.col <= b.col,
    "Intervalo inválido. Use A1:B10.",
  );
  const area = (b.row - a.row + 1) * (b.col - a.col + 1);
  check(
    area <= MAX_CELLS,
    "Intervalo superior a 50 mil células. Escolha uma área menor.",
  );
  return { a, b, area };
}
export type Value = string | number | boolean | null | Date;
export type Item = {
  row: number;
  col: number;
  value: Value;
  format?: string;
  issue?: string;
};
export type Sheet = {
  name: string;
  range?: string;
  cells: Item[];
  hidden: boolean;
};
export type Snapshot = {
  sheets: Sheet[];
  hidden: number;
  restriction?: string;
};
export type OutputSheet = {
  name: string;
  headers: string[];
  rows: Value[][];
  formats?: string[];
};
export type Job =
  | { kind: "inspect"; bytes: Uint8Array }
  | { kind: "create"; sheets: WorkbookSheet[] }
  | { kind: "export"; sheets: OutputSheet[] }
  | { kind: "edit"; bytes: Uint8Array; edit: WorkbookEdit };
export type Written = { bytes: Uint8Array<ArrayBuffer>; changes: string[] };
