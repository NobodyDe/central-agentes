import type { LlmCallStatus, MessageStatus } from "@prisma/client";

export type ReplyOutcome = {
  callStatus: LlmCallStatus;
  messageStatus: MessageStatus | null;
};

const MESSAGE_STATUS: Record<LlmCallStatus, MessageStatus> = {
  ok: "completa",
  interrompida: "interrompida",
  erro: "erro",
};

// Spec §6.3: a resposta só é gravada se tiver texto.
export const decideOutcome = (input: {
  failed: boolean;
  aborted: boolean;
  hasText: boolean;
}): ReplyOutcome => {
  const callStatus: LlmCallStatus = input.failed
    ? "erro"
    : input.aborted
      ? "interrompida"
      : "ok";
  return {
    callStatus,
    messageStatus: input.hasText ? MESSAGE_STATUS[callStatus] : null,
  };
};
