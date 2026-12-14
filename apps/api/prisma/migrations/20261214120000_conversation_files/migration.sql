CREATE TABLE "conversation_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversation_id" TEXT NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "message_id" TEXT REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "source_id" TEXT REFERENCES "conversation_files"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "conversation_files_conversation_id_idx" ON "conversation_files"("conversation_id");
CREATE INDEX "conversation_files_message_id_idx" ON "conversation_files"("message_id");
