import type { CSSProperties } from "react";
import { Outlet } from "react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "./app-sidebar";

const SIDEBAR_STYLE = {
  "--sidebar-width": "3.75rem",
  "--sidebar-width-icon": "3.75rem",
} as CSSProperties;

export function AppLayout() {
  return (
    <TooltipProvider delayDuration={0}>
      <SidebarProvider open={false} style={SIDEBAR_STYLE}>
        <AppSidebar />
        <SidebarInset className="min-h-svh min-w-0 bg-background">
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
