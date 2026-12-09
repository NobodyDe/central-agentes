import { MAX_MESSAGE_LENGTH } from "@central-agentes/contracts";
import type { ChatStatus } from "ai";
import {
  ArrowUpIcon,
  GlobeIcon,
  MicIcon,
  PaperclipIcon,
  PlusIcon,
  SquareIcon,
  TelescopeIcon,
} from "lucide-react";
import { type KeyboardEvent, useState } from "react";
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

type ChatComposerProps = {
  status: ChatStatus;
  onSend: (text: string) => void;
  onStop: () => void;
  onVoiceClick?: () => void;
};

export function ChatComposer({
  status,
  onSend,
  onStop,
  onVoiceClick,
}: ChatComposerProps) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);

  const busy = status === "submitted" || status === "streaming";
  const tooLong = text.length > MAX_MESSAGE_LENGTH;
  const canSend = text.trim().length > 0 && !tooLong && !busy;

  function submit() {
    if (!canSend) return;
    onSend(text);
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
              <DropdownMenuContent align="start" side="top" className="w-48">
                <DropdownMenuItem>
                  <PaperclipIcon />
                  Anexar arquivos
                </DropdownMenuItem>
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
