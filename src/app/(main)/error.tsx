"use client";

import Link from "next/link";

// 描画中に例外が起きても白画面で終わらせず、再試行とホームへの導線を出す
export default function MainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
      <p className="text-muted text-sm">読み込めませんでした</p>
      <div className="flex items-center gap-2">
        <button className="btn" onClick={() => reset()}>もう一度試す</button>
        <Link href="/home" className="btn-ghost border border-app">ホームへ戻る</Link>
      </div>
      {error?.digest && <p className="text-xs text-muted">エラーコード: {error.digest}</p>}
    </div>
  );
}
