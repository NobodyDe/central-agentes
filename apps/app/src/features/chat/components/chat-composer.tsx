import {
  type ChatFile,
  fileSchema,
  MAX_FILE_BYTES,
  MAX_MESSAGE_LENGTH,
} from "@central-agentes/contracts";
import type { ChatStatus } from "ai";
import {
  ArrowUpIcon,
  GlobeIcon,
  MicIcon,
  PaperclipIcon,
  PlusIcon,
  SquareIcon,
  TelescopeIcon,
  XIcon,
} from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { chatFetch } from "@/lib/api-client";

type ChatComposerProps = {
  status: ChatStatus;
  savingModel: boolean;
  conversationId: string;
  files: ChatFile[];
  recent?: ChatFile;
  onSend: (text: string, file?: ChatFile, skipFiles?: boolean) => void;
  onStop: () => void;
  onVoiceClick?: () => void;
};

export function ChatComposer({
  conversationId,
  files,
  recent,
  status,
  savingModel,
  onSend,
  onStop,
  onVoiceClick,
}: ChatComposerProps) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<ChatFile>();
  const [skipFiles, setSkipFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [issue, setIssue] = useState("");
  const path = `/api/conversations/${conversationId}/files`;
  async function upload(file: File) {
    setIssue("");
    if (file.size > MAX_FILE_BYTES) {
      setIssue("O limite é de 5 MiB por arquivo.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await chatFetch(path, { method: "POST", body });
      setSelected(fileSchema.parse(await response.json()));
    } catch (error) {
      setIssue(
        error instanceof Error ? error.message : "Falha ao enviar arquivo.",
      );
    } finally {
      setUploading(false);
    }
  }
  async function remove() {
    if (!selected) return;
    if (!files.some((f) => f.id === selected.id)) {
      try {
        await chatFetch(`${path}/${selected.id}`, { method: "DELETE" });
      } catch {
        setIssue(
          "Não foi possível excluir o envio pendente. Ele expira em 24 h.",
        );
      }
    }
    setSelected(undefined);
  }

  const busy = status === "submitted" || status === "streaming";
  const tooLong = text.length > MAX_MESSAGE_LENGTH;
  const canSend =
    text.trim().length > 0 && !tooLong && !busy && !uploading && !savingModel;

  function submit() {
    if (!canSend) return;
    onSend(text, selected, !selected && skipFiles);
    setSkipFiles(false);
    setSelected(undefined);
    setIssue("");
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  }

  function handleVoiceClick() {
    setRecording((prev) => !prev);
    onVoiceClick?.();
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="px-4 pt-2 pb-4"
    >
      <div className="mx-auto max-w-3xl">
        <input
          ref={input}
          type="file"
          className="hidden"
          accept=".pdf,.xlsx,.csv,.md,.txt"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
        {uploading && (
          <p role="status" className="mb-2 text-xs">
            Enviando arquivo…
          </p>
        )}
        {issue && (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {issue}
          </p>
        )}
        {!selected && files.length > 0 && (
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <PaperclipIcon className="size-3.5 shrink-0" />
            <span className="truncate" title={recent?.name}>
              {skipFiles
                ? "Sem consultar arquivos nesta pergunta"
                : `Disponível nesta conversa · ${recent?.name ?? "Arquivos gerados"}`}
            </span>
            <button
              type="button"
              className="ml-auto shrink-0 underline underline-offset-2"
              onClick={() => setSkipFiles(!skipFiles)}
            >
              {skipFiles ? "Permitir consulta" : "Não usar agora"}
            </button>
          </div>
        )}
        {selected && (
          <div className="mb-2 flex items-center gap-2 text-sm">
            <PaperclipIcon className="size-4 shrink-0" />
            <span className="truncate">{selected.name}</span>
            <button
              type="button"
              onClick={remove}
              aria-label="Remover anexo"
              className="rounded p-1 hover:bg-muted"
            >
              <XIcon className="size-4" />
            </button>
            <span className="ml-auto text-xs text-muted-foreground">
              Trechos vão ao provedor de IA. Busca web desativada neste envio.
            </span>
          </div>
        )}
        <InputGroup>
          <InputGroupTextarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Escreva uma mensagem..."
            aria-label="Mensagem"
            aria-invalid={tooLong ? true : undefined}
            className="max-h-48 min-h-14"
          />
          <InputGroupAddon align="block-end" className="pt-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <InputGroupButton
                  aria-label="Adicionar contexto"
                  type="button"
                  size="icon-sm"
                  variant="outline"
                >
                  <PlusIcon />
                </InputGroupButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                side="top"
                className="w-64 max-h-72 overflow-y-auto"
              >
                <DropdownMenuItem
                  disabled={uploading || busy || !!selected}
                  onSelect={() => input.current?.click()}
                >
                  <PaperclipIcon />
                  Anexar arquivo
                </DropdownMenuItem>
                <p className="px-2 pb-1 text-xs text-muted-foreground">
                  PDF, XLSX, CSV, TXT ou MD até 5 MiB. Use dados fictícios.
                  Trechos serão enviados à IA.
                </p>
                {files.length > 0 && (
                  <p className="px-2 py-1 text-xs font-medium">
                    Reutilizar da conversa
                  </p>
                )}
                {files.map((file) => (
                  <DropdownMenuItem
                    key={file.id}
                    disabled={uploading || busy || !!selected}
                    onSelect={() => {
                      setSelected(file);
                      setIssue("");
                    }}
                  >
                    <span className="truncate">{file.name}</span>
                    <span className="ml-auto shrink-0 text-xs">
                      {Math.ceil(file.size / 1024)} KB
                    </span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <TelescopeIcon />
                  Pesquisa profunda
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <GlobeIcon />
                  Busca na web
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="ml-auto flex items-center gap-1.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <InputGroupButton
                    type="button"
                    size="icon-sm"
                    variant={recording ? "secondary" : "ghost"}
                    aria-label={
                      recording ? "Parar gravação" : "Mensagem de voz"
                    }
                    aria-pressed={recording}
                    onClick={handleVoiceClick}
                  >
                    <MicIcon
                      className={recording ? "text-destructive" : undefined}
                    />
                  </InputGroupButton>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{recording ? "Parar gravação" : "Mensagem de voz"}</p>
                </TooltipContent>
              </Tooltip>

              {busy ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InputGroupButton
                      type="button"
                      variant="default"
                      size="icon-sm"
                      onClick={onStop}
                      aria-label="Parar resposta"
                    >
                      <SquareIcon className="size-3.5 fill-current" />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Parar resposta</p>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InputGroupButton
                      type="submit"
                      variant="default"
                      size="icon-sm"
                      disabled={!canSend}
                      aria-label="Enviar mensagem"
                    >
                      <ArrowUpIcon />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Enviar</p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </InputGroupAddon>
        </InputGroup>

        {tooLong && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            A mensagem pode ter no máximo {MAX_MESSAGE_LENGTH} caracteres.
          </p>
        )}
      </div>
    </form>
  );
}
