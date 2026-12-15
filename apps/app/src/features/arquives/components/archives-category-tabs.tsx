import { cn } from "@/lib/utils";
import { FILE_CATEGORY_LABELS, type FileCategory } from "../types";

const CATEGORY_ORDER: FileCategory[] = [
  "all",
  "documents",
  "images",
  "code",
  "other",
];

interface ArchivesCategoryTabsProps {
  activeCategory: FileCategory;
  counts: Record<FileCategory, number>;
  onSelectCategory: (category: FileCategory) => void;
}

export function ArchivesCategoryTabs({
  activeCategory,
  counts,
  onSelectCategory,
}: ArchivesCategoryTabsProps) {
  const categories = CATEGORY_ORDER.filter(
    (category) =>
      category === "all" || counts[category] > 0 || activeCategory === category,
  );

  if (counts.all === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Filtrar por tipo de arquivo"
      className="flex flex-wrap items-center gap-1.5"
    >
      {categories.map((category) => {
        const isActive = activeCategory === category;
        const count = counts[category];

        return (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectCategory(category)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors outline-none",
              isActive
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
            )}
          >
            <span>{FILE_CATEGORY_LABELS[category]}</span>
            <span
              className={cn(
                "tabular-nums",
                isActive ? "text-foreground/75" : "text-muted-foreground/80",
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
