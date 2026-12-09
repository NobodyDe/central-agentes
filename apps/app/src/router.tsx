import { createBrowserRouter } from "react-router";
import { AppLayout } from "@/components/sidebar/app-layout";
import { ArquivesPage } from "@/features/arquives/arquives-page";
import { AutomationsPage } from "@/features/automations/automations-page";
import { ChatPage } from "@/features/chat/chat-page";
import { MenuAgentsPage } from "@/features/menu-agents/menu-agents-page";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <MenuAgentsPage /> },
      { path: "chat", element: <ChatPage /> },
      { path: "chat/:conversationId", element: <ChatPage /> },
      { path: "automations", element: <AutomationsPage /> },
      { path: "arquives", element: <ArquivesPage /> },
    ],
  },
]);
