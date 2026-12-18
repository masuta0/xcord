/**
 * プロフィールURL・APIのユーザー名を1か所で正規化する。
 *
 * ユーザー名（username）は登録時に小文字の [a-z0-9_] へ揃えて保存している。
 * 一方で画面には @masumani のようなハンドルや表示名（ますまに）が出るため、
 * リンクやURLにそのままの文字列が混ざると「見つかりません」になる。
 * ここで必ずDBの username と同じ形に揃える。
 */
export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let s = raw;
  try {
    // プロキシ経由などで二重にエンコードされた値も受け取り側で戻す
    s = decodeURIComponent(s);
  } catch {
    // 壊れたエンコードでも落とさず、そのまま扱う
  }
  return s.trim().replace(/^@+/, "").toLowerCase();
}

/** プロフィールURLを組み立てる。名前が空なら「自分のプロフィール」ルートへ。 */
export function profilePath(raw: string | null | undefined): string {
  const u = normalizeUsername(raw);
  return u ? `/profile/${encodeURIComponent(u)}` : "/profile";
}

/** 未定義値が文字列化されてURLに乗ったときの代表値（/profile/undefined 等） */
export function isPlaceholderUsername(username: string): boolean {
  return username === "" || username === "undefined" || username === "null" || username === "nan";
}
