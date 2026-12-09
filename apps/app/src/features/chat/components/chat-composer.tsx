import { MAX_MESSAGE_LENGTH } from "@central-agentes/contracts";
import type { ChatStatus } from "ai";
import { type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ChatComposerProps = {
  status: ChatStatus;
  onSend: (text: string) => void;
  onStop: () => void;
};

export function ChatComposer({ status, onSend, onStop }: ChatComposerProps) {
  const [text, setText] = useState("");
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

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="border-t border-border p-4"
    >
      <div className="mx-auto flex max-w-3xl items-end gap-2">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Escreva uma mensagem"
          aria-label="Mensagem"
          aria-invalid={tooLong ? true : undefined}
          rows={1}
          className="max-h-48 min-h-10 resize-none"
        />
        {busy && (
          <Button type="button" variant="outline" onClick={onStop}>
            Parar
          </Button>
        )}
        <Button type="submit" disabled={!canSend}>
          Enviar
        </Button>
      </div>
      {tooLong && (
        <p
          role="alert"
          className="mx-auto mt-2 max-w-3xl text-xs text-destructive"
        >
          A mensagem pode ter no máximo {MAX_MESSAGE_LENGTH} caracteres.
        </p>
      )}
    </form>
  );
}
