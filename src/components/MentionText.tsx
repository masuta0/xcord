"use client";
import Link from "next/link";
import { tokenizeContent } from "@/lib/mentions";
import { profilePath } from "@/lib/profile";

export default function MentionText({ content }: { content: string }) {
  const tokens = tokenizeContent(content);
  return (
    <span className="whitespace-pre-wrap break-words">
      {tokens.map((t, i) =>
        t.type === "mention" ? (
          <Link key={i} href={profilePath(t.value)} className="accent hover:underline font-medium">
            @{t.value}
          </Link>
        ) : (
          <span key={i}>{t.value}</span>
        )
      )}
    </span>
  );
}
