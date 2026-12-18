import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hordeFetch, hordeError } from "@/lib/horde";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  const id = encodeURIComponent(params.id);
  try {
    const res = await hordeFetch(`/generate/text/status/${id}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = hordeError(res.status, data);
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    if (data.faulted) {
      return NextResponse.json({ done: true, faulted: true, error: "生成に失敗しました。もう一度お試しください。" });
    }
    if (!data.finished) {
      return NextResponse.json({
        done: false,
        waitTime: data.wait_time ?? null,
        queuePosition: data.queue_position ?? null,
      });
    }
    const text = Array.isArray(data.generations) ? String(data.generations[0]?.text ?? "").trim() : "";
    return NextResponse.json({ done: true, text });
  } catch {
    return NextResponse.json({ error: "AI Horde に接続できませんでした" }, { status: 502 });
  }
}
