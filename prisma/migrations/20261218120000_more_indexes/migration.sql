-- 一覧・件数カウント・関連取得を速くするためのインデックス
CREATE INDEX IF NOT EXISTS "Post_parentId_createdAt_idx" ON "Post"("parentId", "createdAt");
CREATE INDEX IF NOT EXISTS "Like_postId_idx" ON "Like"("postId");
CREATE INDEX IF NOT EXISTS "Repost_postId_idx" ON "Repost"("postId");
CREATE INDEX IF NOT EXISTS "Comment_postId_idx" ON "Comment"("postId");
CREATE INDEX IF NOT EXISTS "PostReaction_postId_idx" ON "PostReaction"("postId");
CREATE INDEX IF NOT EXISTS "ChannelReaction_messageId_idx" ON "ChannelReaction"("messageId");
CREATE INDEX IF NOT EXISTS "DMReaction_messageId_idx" ON "DMReaction"("messageId");
CREATE INDEX IF NOT EXISTS "Follow_followingId_idx" ON "Follow"("followingId");
CREATE INDEX IF NOT EXISTS "Notification_recipientId_createdAt_idx" ON "Notification"("recipientId", "createdAt");
CREATE INDEX IF NOT EXISTS "ServerMember_serverId_idx" ON "ServerMember"("serverId");
CREATE INDEX IF NOT EXISTS "Channel_serverId_idx" ON "Channel"("serverId");
