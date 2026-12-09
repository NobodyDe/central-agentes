import { SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatFilterTab } from "../types";

interface ChatSidebarTabsProps {
  activeTab: ChatFilterTab;
  onTabChange: (tab: ChatFilterTab) => void;
}

const TABS: { value: ChatFilterTab; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "unread", label: "Não lidas" },
];

export function ChatSidebarTabs({
  activeTab,
  onTabChange,
}: ChatSidebarTabsProps) {
  return (
    <div className="flex items-center justify-between border-b border-border px-3">
      <div className="flex items-center gap-4" role="tablist">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.value;

          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "relative pb-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label="Opções de ordenação"
        className="mb-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <SlidersHorizontal className="size-4" />
      </button>
    </div>
  );
}
