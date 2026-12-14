import { DownloadIcon } from "lucide-react";
import { Streamdown } from "streamdown";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import type { ChatUIMessage } from "../types";
import { isWebSearchPart, WebSearchPart } from "./web-search-part";

type MessageItemProps = {
  conversationId: string;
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
    .join("")
    .replace(/\[([^\]\n]+)\]\(sandbox:[^)\n]*\)/gi, "$1");
}

export function MessageItem({
  message,
  isStreaming,
  conversationId,
}: MessageItemProps) {
  const file = message.metadata?.file;
  const consulted = message.metadata?.consulted;
  const download = file && (
    <a
      className="flex w-fit max-w-full items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm hover:bg-muted"
      href={`/api/conversations/${conversationId}/files/${file.id}`}
      download={file.name}
    >
      <DownloadIcon className="size-4 shrink-0" />
      <span className="truncate">{file.name}</span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {Math.ceil(file.size / 1024)} KB
      </span>
    </a>
  );
  const text = messageText(message);
  const searches = message.parts.filter(isWebSearchPart);
  const status = message.metadata?.status;
  const statusLabel =
    status === "interrompida" || status === "erro"
      ? STATUS_LABEL[status]
      : null;

  if (
    message.role === "assistant" &&
    !text &&
    searches.length === 0 &&
    !file &&
    !consulted
  ) {
    return null;
  }

  if (message.role === "user") {
    return (
      <Message align="end">
        <MessageContent className="gap-1.5">
          {download}
          {message.metadata?.skipFiles && (
            <span className="text-xs text-muted-foreground">
              Sem consulta a arquivos
            </span>
          )}
          <Bubble align="end" variant="user" className="max-w-[78%]">
            <BubbleContent className="rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap">
              {text}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  return (
    <Message align="start">
      <MessageContent className="gap-2">
        {searches.map((part) => (
          <WebSearchPart key={part.toolCallId} part={part} />
        ))}
        {consulted && (
          <div className="text-xs text-muted-foreground">
            <p className="break-all">
              Consultado · {consulted.file.name} ·{" "}
              {consulted.sheet &&
                `${consulted.sheet}${consulted.range ? `!${consulted.range}` : ""} · `}
              {consulted.scope}
            </p>
            {consulted.pages?.length ? (
              <nav
                className="mt-1 flex flex-wrap gap-1"
                aria-label="Páginas do PDF"
              >
                {consulted.pages.map((page) =>
                  consulted.canPreview ? (
                    <a
                      key={page}
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`/api/conversations/${conversationId}/files/${consulted.file.id}/preview#page=${page}`}
                      className="rounded border px-1.5 py-0.5 hover:bg-muted"
                      aria-label={`Abrir página ${page} de ${consulted.file.name}`}
                    >
                      p. {page}
                    </a>
                  ) : (
                    <span key={page}>p. {page}</span>
                  ),
                )}
              </nav>
            ) : null}
            {file && consulted.changes?.length ? (
              <details className="mt-2 rounded-lg border p-2">
                <summary className="cursor-pointer">
                  Alterações na cópia ({consulted.changes.length})
                </summary>
                <ul className="mt-1 list-inside list-disc break-words">
                  {consulted.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </details>
            ) : null}
            {consulted.warning && (
              <details
                open
                className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-foreground"
              >
                <summary className="cursor-pointer font-medium">
                  Atenção aos dados do arquivo
                </summary>
                <p className="mt-1 whitespace-pre-wrap break-words leading-5">
                  {consulted.warning}
                </p>
              </details>
            )}
          </div>
        )}
        {text && (
          <Bubble align="start" variant="agent" className="max-w-[82%]">
            <BubbleContent className="rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
              <Streamdown isAnimating={isStreaming}>{text}</Streamdown>
            </BubbleContent>
          </Bubble>
        )}
        {download}
        {statusLabel && (
          <p className="px-1 text-xs italic text-muted-foreground">
            {statusLabel}
          </p>
        )}
      </MessageContent>
    </Message>
  );
}
