import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";
import type { ChatUIMessage } from "../types";

type MessageItemProps = {
  message: ChatUIMessage;
  isStreaming: boolean;
};

const STATUS_LABEL = {
  interrompida: "interrompida",
  erro: "falhou",
} as const;

function messageText(message: ChatUIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

export function MessageItem({ message, isStreaming }: MessageItemProps) {
  const text = messageText(message);
  const status = message.metadata?.status;
  const statusLabel =
    status === "interrompida" || status === "erro"
      ? STATUS_LABEL[status]
      : null;

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[80%] whitespace-pre-wrap break-words rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground">
          {text}
        </p>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div
        className={cn(
          "max-w-[80%] min-w-0 rounded-2xl bg-muted px-4 py-2 text-sm",
          !text && "text-muted-foreground",
        )}
      >
        {text ? (
          <Streamdown isAnimating={isStreaming}>{text}</Streamdown>
        ) : (
          <span>{isStreaming ? "Pensando..." : "(sem resposta)"}</span>
        )}
        {statusLabel && (
          <p className="mt-1 text-xs italic text-muted-foreground">
            {statusLabel}
          </p>
        )}
      </div>
    </div>
  );
}
