import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { profilePath } from "@/lib/profile";

// /profile に来たら必ず「自分のプロフィール」へ送る。
// サイドバーのリンクがセッション未取得の瞬間に /profile/undefined を作ってしまい
// 「見つかりません」になる問題の受け皿でもある。JWTの名前は使わずDBから引く。
export default async function MyProfile() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true },
  });
  if (!me?.username) redirect("/home");

  redirect(profilePath(me.username));
}
