import type {
  ConversationSummary,
  MessageMetadata,
} from "@central-agentes/contracts";
import type { UIMessage } from "ai";

export type ChatFilterTab = "all" | "unread";

export type ChatUIMessage = UIMessage<MessageMetadata>;

export interface ChatProject {
  id: string;
  name: string;
}

export interface ChatAgentItem {
  id: string;
  name: string;
  avatarUrl?: string | null;
  badge?: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  projectId?: string | null;
}

const dayFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? timeFormat.format(date)
    : dayFormat.format(date);
}

export function toChatAgentItem(
  summary: ConversationSummary,
  avatarUrl?: string | null,
): ChatAgentItem {
  return {
    id: summary.id,
    name: summary.agentName,
    avatarUrl: avatarUrl ?? null,
    lastMessage: summary.title ?? summary.lastMessagePreview ?? "",
    lastMessageAt: formatUpdatedAt(summary.updatedAt),
    unreadCount: 0,
  };
}
