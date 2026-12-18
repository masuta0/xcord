// AI Horde (https://aihorde.net) クライアント用の共通処理。
// 匿名キー "0000000000" で登録なしに試せるが、混雑時は 429 TooManyPrompts が返る。
// 個人キーを使う場合は環境変数 AI_HORDE_API_KEY を設定する。

export const HORDE_API_BASE = "https://aihorde.net/api/v2";
export const HORDE_CLIENT_AGENT = "xcord:1.0.0:https://github.com/masuta0/xcord";

export function hordeApiKey(): string {
  return process.env.AI_HORDE_API_KEY?.trim() || "0000000000";
}

export function hordeHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    apikey: hordeApiKey(),
    "Client-Agent": HORDE_CLIENT_AGENT,
  };
}

export async function hordeFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${HORDE_API_BASE}${path}`, {
    ...init,
    headers: { ...hordeHeaders(), ...((init?.headers as Record<string, string>) || {}) },
    cache: "no-store",
  });
}

/** AI Horde のエラー応答を、画面に出せる日本語メッセージに変換する */
export function hordeError(status: number, body: any): { status: number; message: string; code?: string } {
  const rc = typeof body?.rc === "string" ? body.rc : undefined;

  if (status === 429 || rc === "TooManyPrompts") {
    return {
      status: 429,
      code: "TooManyPrompts",
      message: "AI Horde の匿名キューが混み合っています。少し時間をおいてからもう一度お試しください。",
    };
  }
  if (status === 402 || rc === "KudosUpfront") {
    return {
      status: status || 402,
      code: rc,
      message: "この内容はKudos（利用ポイント）が必要です。モデルや設定を変えてお試しください。",
    };
  }
  if (status === 503) {
    return {
      status: 503,
      code: rc,
      message: "AI Horde が混み合っています。少し待ってからお試しください。",
    };
  }
  return {
    status: status && status >= 400 ? status : 502,
    code: rc,
    message:
      typeof body?.message === "string" && body.message
        ? `AI Horde: ${body.message}`
        : "AI Horde でエラーが発生しました。",
  };
}

export function clampNumber(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** AI Horde の画像サイズは 64 の倍数が前提 */
export function snapTo64(v: number): number {
  return Math.max(64, Math.round(v / 64) * 64);
}
