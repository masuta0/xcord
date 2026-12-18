import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// DM会話リスト取得
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  const uid = session.user.id;

  // 以前は相手ごとの最新1件を選ぶために全DMを取得してJS側で集計していたため、
  // DMが増えるほど遅くなっていた（さらに 10 秒ごとに再取得されていた）。
  // DB側で「相手ごとの最新1件」と未読数をまとめて計算する。
  type Row = {
    partnerId: string;
    messageId: string;
    content: string;
    createdAt: Date;
    senderId: string;
    receiverId: string;
    read: boolean;
    unreadCount: number | bigint;
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };

  const rows = await prisma.$queryRaw<Row[]>`
    WITH my AS (
      SELECT dm.*,
             CASE WHEN dm."senderId" = ${uid} THEN dm."receiverId" ELSE dm."senderId" END AS partner_id,
             dm."createdAt" AS created_at,
             dm."senderId" AS sender_id,
             dm."receiverId" AS receiver_id,
             dm.read AS read_flag
      FROM "DirectMessage" dm
      WHERE dm."senderId" = ${uid} OR dm."receiverId" = ${uid}
    ),
    latest AS (
      SELECT DISTINCT ON (partner_id)
        partner_id, id, content, created_at, sender_id, receiver_id, read_flag
      FROM my
      ORDER BY partner_id, created_at DESC, id DESC
    ),
    unread AS (
      SELECT "senderId" AS partner_id, COUNT(*)::int AS cnt
      FROM "DirectMessage"
      WHERE "receiverId" = ${uid} AND read = false
      GROUP BY "senderId"
    )
    SELECT
      l.partner_id AS "partnerId",
      l.id AS "messageId",
      l.content AS "content",
      l.created_at AS "createdAt",
      l.sender_id AS "senderId",
      l.receiver_id AS "receiverId",
      l.read_flag AS "read",
      COALESCE(u.cnt, 0) AS "unreadCount",
      usr.id AS "userId",
      usr.username AS "username",
      usr."displayName" AS "displayName",
      usr."avatarUrl" AS "avatarUrl"
    FROM latest l
    JOIN "User" usr ON usr.id = l.partner_id
    LEFT JOIN unread u ON u.partner_id = l.partner_id
    ORDER BY l.created_at DESC
    LIMIT 100
  `;

  return NextResponse.json(
    rows.map((r) => ({
      partner: { id: r.userId, username: r.username, displayName: r.displayName, avatarUrl: r.avatarUrl },
      lastMessage: {
        id: r.messageId,
        content: r.content,
        createdAt: r.createdAt,
        senderId: r.senderId,
        receiverId: r.receiverId,
        read: r.read,
      },
      unreadCount: Number(r.unreadCount || 0),
    }))
  );
}
