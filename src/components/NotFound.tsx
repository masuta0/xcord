import Link from "next/link";

/** 見つからないときに「行き止まり」にしないための共通表示（常にホームへ戻れる） */
export default function NotFound({ message = "見つかりません" }: { message?: string }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <p className="text-sm">
        <span className="font-medium text-primary">{message}</span>{" "}
        <Link href="/home" className="text-muted underline hover:text-primary">ホームへ戻る</Link>
      </p>
    </div>
  );
}
