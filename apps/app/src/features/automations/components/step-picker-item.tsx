import { STEP_KINDS } from "../step-kinds";
import type { StepKind } from "../types";

type StepPickerItemProps = {
  kind: StepKind;
  onSelect: (kind: StepKind) => void;
};

export function StepPickerItem({ kind, onSelect }: StepPickerItemProps) {
  const meta = STEP_KINDS[kind];
  const Icon = meta.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(kind)}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {meta.label}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {meta.description}
        </span>
      </span>
    </button>
  );
}
