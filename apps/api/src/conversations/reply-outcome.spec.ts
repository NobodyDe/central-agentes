import type { LlmCallStatus, MessageStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { decideOutcome } from "./reply-outcome.js";

const cases: [
  boolean,
  boolean,
  boolean,
  LlmCallStatus,
  MessageStatus | null,
][] = [
  [false, false, true, "ok", "completa"],
  [false, true, true, "interrompida", "interrompida"],
  [false, true, false, "interrompida", null],
  [true, false, true, "erro", "erro"],
  [true, false, false, "erro", null],
];

describe("decideOutcome", () => {
  it.each(cases)(
    "failed=%s aborted=%s hasText=%s → %s / %s",
    (failed, aborted, hasText, callStatus, messageStatus) => {
      expect(decideOutcome({ failed, aborted, hasText })).toEqual({
        callStatus,
        messageStatus,
      });
    },
  );
});
