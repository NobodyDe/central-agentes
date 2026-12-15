import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  type ArchiveFile,
  type ArchiveViewMode,
  formatFileSize,
} from "../types";

interface FileCardProps {
  file: ArchiveFile;
  agentName: string;
  viewMode: ArchiveViewMode;
  isSelectionMode: boolean;
  isSelected: boolean;
  onClick: (file: ArchiveFile) => void;
}

function getExtensionBadgeClasses(extension: string): string {
  switch (extension.toUpperCase()) {
    case "MD":
    case "DOC":
    case "DOCX":
      return "bg-sky-500/15 text-sky-300 border-sky-400/20";
    case "PDF":
      return "bg-rose-500/15 text-rose-300 border-rose-400/20";
    case "JSON":
    case "TS":
    case "JS":
    case "PY":
      return "bg-amber-500/15 text-amber-300 border-amber-400/20";
    case "PNG":
    case "JPG":
    case "JPEG":
    case "SVG":
    case "WEBP":
      return "bg-violet-500/15 text-violet-300 border-violet-400/20";
    default:
      return "bg-accent text-foreground/85 border-border";
  }
}

export function FileCard({
  file,
  agentName,
  viewMode,
  isSelectionMode,
  isSelected,
  onClick,
}: FileCardProps) {
  const badgeClasses = getExtensionBadgeClasses(file.extension);

  if (viewMode === "list") {
    return (
      <button
        type="button"
        onClick={() => onClick(file)}
        aria-pressed={isSelectionMode ? isSelected : undefined}
        className={cn(
          "group flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors outline-none",
          isSelected
            ? "border-primary/50 bg-accent/70"
            : "border-transparent hover:border-border/60 hover:bg-card",
        )}
      >
        {isSelectionMode ? <SelectionIndicator selected={isSelected} /> : null}

        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg border text-[11px] font-semibold tracking-wide",
            badgeClasses,
          )}
        >
          {file.extension}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {file.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">{agentName}</p>
        </div>

        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatFileSize(file.sizeBytes)}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onClick(file)}
      aria-pressed={isSelectionMode ? isSelected : undefined}
      className={cn(
        "group flex w-full flex-col text-left outline-none",
        viewMode === "grid-lg" ? "max-w-68" : "max-w-56",
      )}
    >
      <div
        className={cn(
          "relative flex aspect-square w-full items-center justify-center rounded-2xl border bg-card transition-all",
          isSelected
            ? "border-primary/60 ring-2 ring-primary/30"
            : "border-border/50 group-hover:border-foreground/15 group-hover:bg-accent/45",
        )}
      >
        {isSelectionMode ? (
          <div className="absolute top-3 right-3">
            <SelectionIndicator selected={isSelected} />
          </div>
        ) : null}

        <div
          className={cn(
            "flex items-center justify-center rounded-xl border font-semibold tracking-wide transition-transform group-hover:scale-105",
            viewMode === "grid-lg" ? "size-14 text-sm" : "size-12 text-xs",
            badgeClasses,
          )}
        >
          {file.extension}
        </div>
      </div>

      <div className="mt-2.5 px-0.5">
        <p className="truncate text-sm font-semibold text-foreground">
          {file.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {agentName}
        </p>
      </div>
    </button>
  );
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-muted-foreground/50 bg-background/70",
      )}
    >
      {selected ? <Check className="size-3 stroke-[3]" /> : null}
    </span>
  );
}
