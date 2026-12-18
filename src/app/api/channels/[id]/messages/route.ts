import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractMentions } from "@/lib/mentions";

// このチャンネルが属するサーバーのメンバーかどうかを確認（1クエリで済ませる）
async function ensureMember(channelId: string, userId: string) {
  const channel = await prisma.channel.findFirst({
    where: { id: channelId, server: { members: { some: { userId } } } },
    select: { serverId: true },
  });
  if (!channel) return { ok: false as const };
  return { ok: true as const, serverId: channel.serverId };
}

// メッセージ履歴取得（最新200件を古い順で返す）
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });
  const access = await ensureMember(params.id, session.user.id);
  if (!access.ok) return NextResponse.json({ error: "このチャンネルへのアクセス権がありません" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const limit = Math.min(300, Math.max(1, Number(searchParams.get("limit")) || 200));
  const before = searchParams.get("before");

  // 以前は orderBy asc + take 200 で「最古の200件」しか返しておらず、
  // 200件を超えたチャンネルでは新しいメッセージが見えなくなっていた。
  // 最新から取って反転して返す。
  const args: any = {
    where: { channelId: params.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      reactions: { select: { userId: true, emoji: true } },
    },
  };
  if (before) {
    args.cursor = { id: before };
    args.skip = 1;
  }
  let messages;
  try {
    messages = await prisma.channelMessage.findMany(args);
  } catch {
    delete args.cursor;
    delete args.skip;
    messages = await prisma.channelMessage.findMany(args);
  }
  return NextResponse.json(messages.reverse());
}

// メッセージ送信
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });
  const access = await ensureMember(params.id, session.user.id);
  if (!access.ok) return NextResponse.json({ error: "このチャンネルへのアクセス権がありません" }, { status: 403 });

  const body = await req.json();
  const content = String(body.content || "").slice(0, 2000);
  const images: string[] = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
  if (!content.trim() && images.length === 0) return NextResponse.json({ error: "内容が空" }, { status: 400 });
  const msg = await prisma.channelMessage.create({
    data: {
      content,
      imageUrl: images[0] || body.imageUrl || null,
      images,
      channelId: params.id,
      userId: session.user.id,
    },
    include: {
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      channel: { select: { name: true, server: { select: { id: true, name: true } } } },
    },
  });

  // Xモードでも「どこで・誰から」がわかるよう、チャンネルの他メンバー全員に
  // channel_message 通知を永続化する(送信者自身は除く)。
  // 加えて @メンションされたユーザーには type=mention の通知も作成。
  const members = await prisma.serverMember.findMany({
    where: { serverId: access.serverId, userId: { not: session.user.id } },
    select: { userId: true },
  });
  const contextLabel = `${msg.channel.server.name} ・ #${msg.channel.name}`;
  const preview = content.slice(0, 80);
  if (members.length > 0) {
    await prisma.notification.createMany({
      data: members.map((m) => ({
        type: "channel_message",
        recipientId: m.userId,
        actorId: session.user.id,
        entityId: params.id,
        serverId: access.serverId,
        contextLabel,
        preview,
      })),
    });
  }
  const mentioned = extractMentions(content);
  if (mentioned.length > 0) {
    const users = await prisma.user.findMany({ where: { username: { in: mentioned } }, select: { id: true } });
    const targets = users.filter((u) => u.id !== session.user.id);
    if (targets.length > 0) {
      await prisma.notification.createMany({
        data: targets.map((u) => ({
          type: "mention",
          recipientId: u.id,
          actorId: session.user.id,
          entityId: params.id,
          serverId: access.serverId,
          contextLabel,
          preview,
        })),
      });
    }
  }

  const { channel, ...msgOut } = msg;
  const result = { ...msgOut, reactions: [] as any[] };

  // ソケット側にも「どこで・誰から」を伝えて即時のブラウザ通知に使えるようにする
  return NextResponse.json({
    ...result,
    _notif: {
      serverId: access.serverId,
      channelId: params.id,
      contextLabel,
      preview,
      recipients: members.map((m) => m.userId),
    },
  });
}
