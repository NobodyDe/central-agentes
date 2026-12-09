export type ChatFilterTab = "all" | "unread";

export interface ChatProject {
  id: string;
  name: string;
}

export interface ChatAgentItem {
  id: string;
  name: string;
  avatarUrl?: string;
  badge?: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  projectId?: string | null;
}
