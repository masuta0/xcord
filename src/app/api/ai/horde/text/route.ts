import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hordeFetch, hordeError, clampNumber } from "@/lib/horde";
import { buildChatPrompt, type ChatMessage } from "@/lib/persona";

// 匿名キューで動かしやすい小型の指示追従モデル。先頭から使えるものがあれば使われる。
const DEFAULT_TEXT_MODELS = [
  "koboldcpp/Llama-3.2-3B-Instruct",
  "koboldcpp/Llama-3.2-1B-Instruct",
  "koboldcpp/Qwen2.5-0.5B-Instruct",
];

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "未認証" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const messages: ChatMessage[] = Array.isArray(body?.messages)
    ? body.messages
        .filter(
          (m: any) =>
            m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim()
        )
        .slice(-12)
        .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2000) }))
    : [];

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "メッセージを入力してください" }, { status: 400 });
  }

  const prompt = buildChatPrompt(
    typeof body?.persona === "string" ? body.persona : undefined,
    messages,
    typeof body?.customPersona === "string" ? body.customPersona.slice(0, 200) : undefined
  );
  if (prompt.length > 12000) {
    return NextResponse.json({ error: "会話が長すぎます。新しい会話を始めてください。" }, { status: 400 });
  }

  const requestedModel = typeof body?.model === "string" ? body.model.trim() : "";
  const models = requestedModel ? [requestedModel] : DEFAULT_TEXT_MODELS;

  const payload = {
    prompt,
    params: {
      max_length: clampNumber(body?.maxLength, 32, 500, 220),
      max_context_length: 2048,
      temperature: 0.85,
      top_p: 0.9,
      top_k: 40,
      rep_pen: 1.1,
      stop_sequence: ["\nユーザー:", "\nアシスタント:"],
    },
    models,
    nsfw: false,
    censor_nsfw: true,
    trusted_workers: false,
    slow_workers: true,
  };

  try {
    const res = await hordeFetch("/generate/text/async", { method: "POST", body: JSON.stringify(payload) });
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
