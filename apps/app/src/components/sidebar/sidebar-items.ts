import {
  BotMessageSquare,
  Folder,
  LayoutGrid,
  type LucideIcon,
  Workflow,
} from "lucide-react";

export interface SidebarNavItem {
  title: string;
  to: string;
  icon: LucideIcon;
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  {
    title: "Menu Principal",
    to: "/",
    icon: LayoutGrid,
  },
  {
    title: "Chat dos Agentes",
    to: "/chat",
    icon: BotMessageSquare,
  },
  {
    title: "Automações",
    to: "/automations",
    icon: Workflow,
  },
  {
    title: "Arquivos",
    to: "/arquives",
    icon: Folder,
  },
];
