"use client";

import Link from "next/link";

// ルート直下（ログイン/登録など）で例外が起きたときのエラーバウンダリ
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-primary p-8">
      <p className="text-muted text-sm">読み込めませんでした</p>
      <div className="flex items-center gap-2">
        <button className="btn" onClick={() => reset()}>もう一度試す</button>
        <Link href="/home" className="btn-ghost border border-app">ホームへ戻る</Link>
      </div>
      {error?.digest && <p className="text-xs text-muted">エラーコード: {error.digest}</p>}
    </div>
  );
}
