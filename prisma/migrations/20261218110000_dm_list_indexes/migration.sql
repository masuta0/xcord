-- DM一覧・DM履歴を速くするためのインデックス
CREATE INDEX IF NOT EXISTS "DirectMessage_senderId_createdAt_idx" ON "DirectMessage"("senderId", "createdAt");
CREATE INDEX IF NOT EXISTS "DirectMessage_receiverId_createdAt_idx" ON "DirectMessage"("receiverId", "createdAt");
CREATE INDEX IF NOT EXISTS "DirectMessage_receiverId_read_idx" ON "DirectMessage"("receiverId", "read");
