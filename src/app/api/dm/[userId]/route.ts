import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 特定ユーザーとのDM履歴取得（最新200件を古い順で返す）
export async function GET(req: Request, { params }: { params: { userId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });
  const me = session.user.id;
  const other = params.userId;

  const { searchParams } = new URL(req.url);
  const limit = Math.min(300, Math.max(1, Number(searchParams.get("limit")) || 200));
  const before = searchParams.get("before");

  // 以前は orderBy asc + take 200 で「最古の200件」を返しており、
  // 200件を超えると新しいメッセージが見えなくなっていた。最新から取って反転する。
  const args: any = {
    where: {
      OR: [
        { senderId: me, receiverId: other },
        { senderId: other, receiverId: me },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      reactions: { select: { userId: true, emoji: true } },
    },
  };
  if (before) {
    args.cursor = { id: before };
    args.skip = 1;
  }
  let messages;
  try {
    messages = await prisma.directMessage.findMany(args);
  } catch {
    delete args.cursor;
    delete args.skip;
    messages = await prisma.directMessage.findMany(args);
  }

  // 未読があるときだけ既読化の書き込みをする
  if (messages.some((m) => m.receiverId === me && !m.read)) {
    await prisma.directMessage.updateMany({
      where: { senderId: other, receiverId: me, read: false },
      data: { read: true },
    });
  }

  return NextResponse.json(messages.reverse());
}

// DM送信
export async function POST(req: Request, { params }: { params: { userId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  // ブロック関係チェック(どちらかがブロックしていたら送信不可)
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: session.user.id, blockedId: params.userId },
        { blockerId: params.userId, blockedId: session.user.id },
      ],
    },
  });
  if (block) return NextResponse.json({ error: "ブロック関係のためDMを送信できません" }, { status: 403 });

  const body = await req.json();
  const content = String(body.content || "").slice(0, 2000);
  const images: string[] = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
  if (!content.trim() && images.length === 0) return NextResponse.json({ error: "内容が空です" }, { status: 400 });

  const dm = await prisma.directMessage.create({
    data: {
      senderId: session.user.id,
      receiverId: params.userId,
      content,
      imageUrl: images[0] || body.imageUrl || null,
      images,
    },
    include: {
      sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    },
  });

  // DMも永続化された通知として保存(ブレーズー不在時も後から確認可能にする)
  await prisma.notification.create({
    data: {
      type: "dm",
      recipientId: params.userId,
      actorId: session.user.id,
      entityId: dm.id,
      contextLabel: `${dm.sender.displayName} さんからのDM`,
      preview: content.slice(0, 80),
    },
  });

  return NextResponse.json({ ...dm, reactions: [] });
}
