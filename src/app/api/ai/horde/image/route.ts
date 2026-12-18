import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hordeFetch, hordeError, clampNumber, snapTo64 } from "@/lib/horde";

const SAMPLERS = [
  "k_euler",
  "k_euler_a",
  "k_heun",
  "k_dpm_2",
  "k_dpm_2_a",
  "k_dpm_fast",
  "k_dpm_adaptive",
  "k_dpmpp_2m",
  "k_dpmpp_2s_a",
  "k_dpmpp_sde",
  "k_lms",
  "DDIM",
  "DEIS",
];

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "プロンプトを入力してください" }, { status: 400 });
  if (prompt.length > 4000) {
    return NextResponse.json({ error: "プロンプトが長すぎます（4000文字まで）" }, { status: 400 });
  }

  const width = snapTo64(clampNumber(body?.width, 64, 1536, 512));
  const height = snapTo64(clampNumber(body?.height, 64, 1536, 512));
  const sampler = SAMPLERS.includes(body?.sampler) ? body.sampler : "k_euler";
  const models = Array.isArray(body?.models)
    ? body.models.filter((m: unknown): m is string => typeof m === "string" && !!m).slice(0, 5)
    : [];

  const params: Record<string, unknown> = {
    sampler_name: sampler,
    cfg_scale: clampNumber(body?.cfgScale, 1, 30, 7),
    width,
    height,
    steps: clampNumber(body?.steps, 1, 60, 20),
    karras: body?.karras !== false,
    n: 1,
  };
  if (typeof body?.seed === "string" && body.seed.trim()) params.seed = body.seed.trim();
  else if (Number.isFinite(Number(body?.seed)) && Number(body.seed) > 0) params.seed = String(body.seed);

  const payload = {
    prompt,
    negative_prompt: typeof body?.negativePrompt === "string" ? body.negativePrompt.trim().slice(0, 2000) : "",
    models,
    params,
    nsfw: false,
    censor_nsfw: true,
    trusted_workers: false,
    slow_workers: true,
    r2: true,
    shared: false,
  };

  try {
    const res = await hordeFetch("/generate/async", { method: "POST", body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = hordeError(res.status, data);
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    if (!data?.id) return NextResponse.json({ error: "生成IDを取得できませんでした" }, { status: 502 });
    return NextResponse.json({ id: data.id });
  } catch {
    return NextResponse.json({ error: "AI Horde に接続できませんでした" }, { status: 502 });
  }
}
