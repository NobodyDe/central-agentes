import { cn } from "cn";
import { ChevronRightIcon, ChevronsUpDownIcon } from "lucide-react";
import type { ReactNode } from "react";

export function SettingsSection({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      {title && (
        <h3 className="px-0.5 text-xs font-medium text-muted-foreground">
          {title}
        </h3>
      )}
      {children}
      {description && (
        <p className="px-0.5 text-xs leading-relaxed text-muted-foreground/85">
          {description}
        </p>
      )}
    </section>
  );
}

export function SettingsGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/80 dark:bg-white/[0.03]",
        className,
      )}
    >
      {children}
    </div>
  );
}

type SettingsRowProps = {
  icon?: ReactNode;
  label: string;
  value?: ReactNode;
  trailing?: "chevron" | "select" | "none";
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
};

export function SettingsRow({
  icon,
  label,
  value,
  trailing = "chevron",
  disabled = false,
  title,
  onClick,
}: SettingsRowProps) {
  const isInteractive = Boolean(onClick) && !disabled;

  return (
    <button
      type="button"
      disabled={!isInteractive}
      title={title ?? (disabled ? "Em breve" : undefined)}
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors",
        isInteractive
          ? "cursor-pointer hover:bg-accent/50"
          : "cursor-not-allowed opacity-85",
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-foreground">
        {icon && (
          <span
            className="flex shrink-0 items-center text-muted-foreground"
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
        <span className="truncate">{label}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        {value && <span className="max-w-44 truncate">{value}</span>}
        {trailing === "chevron" && (
          <ChevronRightIcon
            className="size-3.5 shrink-0 text-muted-foreground/75"
            aria-hidden="true"
          />
        )}
        {trailing === "select" && (
          <ChevronsUpDownIcon
            className="size-3.5 shrink-0 text-muted-foreground/75"
            aria-hidden="true"
          />
        )}
      </span>
    </button>
  );
}
