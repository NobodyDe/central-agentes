import { MessageSquareDashed } from "lucide-react";

interface ChatEmptyStateProps {
  message?: string;
}

export function ChatEmptyState({
  message = "Nenhum chat ainda",
}: ChatEmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 text-center">
      <MessageSquareDashed className="size-7 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{message}</p>
    </div>
  );
}
