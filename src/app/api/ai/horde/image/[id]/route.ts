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
    const checkRes = await hordeFetch(`/generate/check/${id}`);
    const check = await checkRes.json().catch(() => ({}));
    if (!checkRes.ok) {
      const e = hordeError(checkRes.status, check);
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    if (check.faulted) {
      return NextResponse.json({ done: true, faulted: true, error: "生成に失敗しました。もう一度お試しください。" });
    }
    if (!check.finished) {
      return NextResponse.json({
        done: false,
        waitTime: check.wait_time ?? null,
        queuePosition: check.queue_position ?? null,
      });
    }

    const statusRes = await hordeFetch(`/generate/status/${id}`);
    const status = await statusRes.json().catch(() => ({}));
    if (!statusRes.ok) {
      const e = hordeError(statusRes.status, status);
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    if (status.faulted) {
      return NextResponse.json({ done: true, faulted: true, error: "生成に失敗しました。もう一度お試しください。" });
    }

    const generations = Array.isArray(status.generations)
      ? status.generations.map((g: any) => ({
          img: g.img,
          seed: g.seed,
          model: g.model,
          workerName: g.worker_name,
          censored: !!g.censored,
        }))
      : [];
    return NextResponse.json({ done: true, generations });
  } catch {
    return NextResponse.json({ error: "AI Horde に接続できませんでした" }, { status: 502 });
  }
}
