import { Link, useLocation } from "react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-items";
import { type SidebarUser, SidebarUserMenu } from "./sidebar-user-menu";
import { TechLabLogo } from "./techlab-logo";

const DEFAULT_USER: SidebarUser = {
  name: "Usuário TechLab",
  email: "usuario@techlab.com",
};

export function AppSidebar() {
  const { pathname } = useLocation();

  return (
    <Sidebar
      collapsible="none"
      className="sticky top-0 h-svh shrink-0 border-r border-sidebar-border"
    >
      <SidebarHeader className="items-center py-3">
        <SidebarMenu className="items-center">
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              tooltip="TechLab"
              className="size-10! justify-center rounded-xl p-0! hover:bg-sidebar-accent"
            >
              <Link to="/" aria-label="TechLab - Ir para o início">
                <TechLabLogo className="w-7 text-sidebar-foreground" />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="items-center">
          <SidebarGroupContent>
            <SidebarMenu className="items-center gap-2">
              {SIDEBAR_NAV_ITEMS.map((item) => {
                const isActive =
                  item.to === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.to);

                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className="size-9! justify-center rounded-lg p-0! [&_svg]:size-5"
                    >
                      <Link to={item.to} aria-label={item.title}>
                        <item.icon />
                        <span className="sr-only">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="items-center py-3">
        <SidebarUserMenu user={DEFAULT_USER} />
      </SidebarFooter>
    </Sidebar>
  );
}
