import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hordeHeaders } from "@/lib/horde";
import { HORDE_API_BASE } from "@/lib/horde";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") === "text" ? "text" : "image";

  try {
    const res = await fetch(`${HORDE_API_BASE}/status/models?type=${type}`, {
      headers: hordeHeaders(),
      next: { revalidate: 60 },
    });
    const data = await res.json().catch(() => []);
    if (!res.ok || !Array.isArray(data)) {
      return NextResponse.json({ error: "モデル一覧を取得できませんでした" }, { status: 502 });
    }
    const models = data
      .filter((m: any) => m && typeof m.name === "string" && (m.count ?? 0) > 0)
      .sort((a: any, b: any) => (b.count ?? 0) - (a.count ?? 0))
      .slice(0, 40)
      .map((m: any) => ({ name: m.name as string, count: Number(m.count) || 0 }));
    return NextResponse.json(models);
  } catch {
    return NextResponse.json({ error: "AI Horde に接続できませんでした" }, { status: 502 });
  }
}
