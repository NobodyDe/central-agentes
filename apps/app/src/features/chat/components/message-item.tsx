import { Streamdown } from "streamdown";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import type { ChatUIMessage } from "../types";
import { isWebSearchPart, WebSearchPart } from "./web-search-part";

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
  const searches = message.parts.filter(isWebSearchPart);
  const status = message.metadata?.status;
  const statusLabel =
    status === "interrompida" || status === "erro"
      ? STATUS_LABEL[status]
      : null;

  if (message.role === "assistant" && !text && searches.length === 0) {
    return null;
  }

  if (message.role === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent className="whitespace-pre-wrap">
              {text}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  return (
    <Message>
      <MessageContent className="gap-2">
        {searches.map((part) => (
          <WebSearchPart key={part.toolCallId} part={part} />
        ))}
        {text && <Streamdown isAnimating={isStreaming}>{text}</Streamdown>}
        {statusLabel && (
          <p className="text-xs italic text-muted-foreground">{statusLabel}</p>
        )}
      </MessageContent>
    </Message>
  );
}
