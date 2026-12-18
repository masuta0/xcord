"use client";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * チャットのスクロール位置を安定させるフック。
 *
 * これまでは messages が変わるたびに scrollIntoView({ behavior: "smooth" }) を
 * 呼んでいたため、初回表示でも上からアニメーションしたり、画像の読み込みや
 * 再取得のタイミングで途中のメッセージ位置に止まって「変なところから始まる」
 * ように見えていた。
 *
 * - 会話/チャンネルを開いた直後: いきなり最下部へ（アニメーションなし）
 * - 新着メッセージ: 最下部付近にいるときだけ追従（上に読んでいるときは動かさない）
 * - 画像読み込みなどで高さが変わったとき: 追従中なら最下部に留まる
 */
export function useStickyBottomScroll(key: string, dep: unknown) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const keyRef = useRef<string | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keyRef.current !== key) {
      keyRef.current = key;
      stickRef.current = true;
      el.scrollTop = el.scrollHeight;
      return;
    }
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [key, dep]);

  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || !content || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (stickRef.current && keyRef.current === key) el.scrollTop = el.scrollHeight;
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [key, dep]);

  return { scrollRef, contentRef };
}
