"use client";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { Sparkles, Image as ImageIcon, MessageCircle, Send, Loader2, RotateCcw } from "lucide-react";
import { PERSONAS, getPersona } from "@/lib/persona";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type GenImage = { img: string; seed?: string; model?: string };
type ChatMessage = { role: "user" | "assistant"; content: string };
type HordeModel = { name: string; count: number };

const SIZES = [
  { label: "512 × 512", w: 512, h: 512 },
  { label: "768 × 768", w: 768, h: 768 },
  { label: "1024 × 1024", w: 1024, h: 1024 },
  { label: "768 × 512（横長）", w: 768, h: 512 },
  { label: "512 × 768（縦長）", w: 512, h: 768 },
];

export default function StudioPage() {
  const [tab, setTab] = useState<"image" | "chat">("image");

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 bg-primary/90 backdrop-blur border-b border-app z-10 px-4 py-3 flex items-center gap-2">
        <Sparkles size={20} className="accent" />
        <div>
          <div className="font-bold text-xl">AI Studio</div>
          <div className="text-xs text-muted">AI Horde（無料・匿名キー）で画像生成とチャット</div>
        </div>
      </header>

      <div className="flex border-b border-app">
        <TabBtn active={tab === "image"} onClick={() => setTab("image")}>
          <ImageIcon size={16} /> 画像生成
        </TabBtn>
        <TabBtn active={tab === "chat"} onClick={() => setTab("chat")}>
          <MessageCircle size={16} /> チャット
        </TabBtn>
      </div>

      {tab === "image" ? <ImageStudio /> : <ChatStudio />}
    </div>
  );
}

function TabBtn({ active, onClick, children }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors relative
        ${active ? "text-primary" : "text-muted"} hover:bg-secondary/60`}
    >
      {children}
      {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 accent-bg rounded-full" />}
    </button>
  );
}

/* ---------------- 画像生成 ---------------- */

function ImageStudio() {
  const [prompt, setPrompt] = useState("");
  const [negative, setNegative] = useState("");
  const [sizeIdx, setSizeIdx] = useState(0);
  const [steps, setSteps] = useState(20);
  const [model, setModel] = useState("");
  const { data: models } = useSWR<HordeModel[]>("/api/ai/horde/models?type=image", fetcher);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState<GenImage[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  async function generate() {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError("");
    setImages([]);
    setStatus("AI Horde に依頼を送っています...");
    try {
      const size = SIZES[sizeIdx];
      const res = await fetch("/api/ai/horde/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          negativePrompt: negative,
          width: size.w,
          height: size.h,
          steps,
          models: model ? [model] : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "生成を依頼できませんでした");
        setBusy(false);
        setStatus("");
        return;
      }
      poll(data.id);
    } catch {
      setError("通信に失敗しました");
      setBusy(false);
      setStatus("");
    }
  }

  function poll(id: string) {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/ai/horde/image/${encodeURIComponent(id)}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (timer.current) clearInterval(timer.current);
          setError(data.error || "状態を取得できませんでした");
          setBusy(false);
          setStatus("");
          return;
        }
        if (!data.done) {
          const parts: string[] = [];
          if (data.queuePosition != null) parts.push(`順番待ち ${data.queuePosition}`);
          if (data.waitTime != null) parts.push(`目安 約${data.waitTime}秒`);
          setStatus(parts.length ? `生成待ち...（${parts.join("・")}）` : "生成待ち...");
          return;
        }
        if (timer.current) clearInterval(timer.current);
        setBusy(false);
        setStatus("");
        if (data.faulted || data.error) {
          setError(data.error || "生成に失敗しました");
          return;
        }
        const gens: GenImage[] = Array.isArray(data.generations) ? data.generations : [];
        if (!gens.length) {
          setError("画像が返ってきませんでした");
          return;
        }
        setImages(gens);
      } catch {
        // 一時的な通信エラーは次のポーリングで再試行
      }
    }, 3000);
  }

  return (
    <div className="p-4 space-y-4 max-w-3xl">
      <div className="card space-y-3">
        <textarea
          className="input resize-none"
          rows={3}
          placeholder="例: 夕焼けの海辺で遊ぶ柴犬、水彩画、やわらかい光"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={busy}
        />
        <input
          className="input"
          placeholder="ネガティブプロンプト（任意）: 例 blurry, low quality"
          value={negative}
          onChange={(e) => setNegative(e.target.value)}
          disabled={busy}
        />
        <div className="flex flex-wrap gap-2 text-sm">
          <select className="input w-auto" value={sizeIdx} onChange={(e) => setSizeIdx(Number(e.target.value))} disabled={busy}>
            {SIZES.map((s, i) => (
              <option key={s.label} value={i}>{s.label}</option>
            ))}
          </select>
          <select className="input w-auto" value={model} onChange={(e) => setModel(e.target.value)} disabled={busy}>
            <option value="">モデル: おまかせ</option>
            {(models || []).map((m) => (
              <option key={m.name} value={m.name}>{m.name}（{m.count}）</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-muted">
            steps
            <input
              type="number"
              className="input w-20"
              min={1}
              max={60}
              value={steps}
              onChange={(e) => setSteps(Number(e.target.value))}
              disabled={busy}
            />
          </label>
          <button className="btn flex items-center gap-2 ml-auto" onClick={generate} disabled={busy || !prompt.trim()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            生成する
          </button>
        </div>
      </div>

      {status && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 size={14} className="animate-spin" /> {status}
        </div>
      )}
      {error && (
        <div className="card text-sm text-red-400 flex items-start gap-2">
          <span className="flex-1">{error}</span>
          <button className="btn-ghost border border-app text-xs" onClick={generate} disabled={busy}>再試行</button>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {images.map((g, i) => (
            <div key={i} className="card p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.img} alt={`AI Horde generated image ${i + 1}`} className="w-full rounded-md" />
              <div className="text-xs text-muted mt-1 flex flex-wrap gap-2">
                {g.model && <span>model: {g.model}</span>}
                {g.seed && <span>seed: {g.seed}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted">
        AI Horde は無料の分散型生成サービスです。匿名キューは混み合うことがあり、その場合は少し待ってから再試行してください。
      </p>
    </div>
  );
}

/* ---------------- チャット ---------------- */

function ChatStudio() {
  const { data: models } = useSWR<HordeModel[]>("/api/ai/horde/models?type=text", fetcher);
  const [persona, setPersona] = useState("friendly");
  const [customPersona, setCustomPersona] = useState("");
  const [model, setModel] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setError("");
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setStatus("返事を考えています...");
    try {
      const res = await fetch("/api/ai/horde/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next,
          persona,
          customPersona,
          model: model || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "送信できませんでした");
        setBusy(false);
        setStatus("");
        return;
      }
      poll(data.id);
    } catch {
      setError("通信に失敗しました");
      setBusy(false);
      setStatus("");
    }
  }

  function poll(id: string) {
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/ai/horde/text/${encodeURIComponent(id)}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (timer.current) clearInterval(timer.current);
          setError(data.error || "状態を取得できませんでした");
          setBusy(false);
          setStatus("");
          return;
        }
        if (!data.done) {
          const parts: string[] = [];
          if (data.queuePosition != null) parts.push(`順番待ち ${data.queuePosition}`);
          if (data.waitTime != null) parts.push(`目安 約${data.waitTime}秒`);
          setStatus(parts.length ? `返事を待っています...（${parts.join("・")}）` : "返事を待っています...");
          return;
        }
        if (timer.current) clearInterval(timer.current);
        setBusy(false);
        setStatus("");
        if (data.faulted || data.error) {
          setError(data.error || "返事を生成できませんでした");
          return;
        }
        const reply = String(data.text || "").trim();
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: reply || "（うまく返事を作れませんでした。もう一度お試しください）" },
        ]);
      } catch {
        // 次のポーリングで再試行
      }
    }, 3000);
  }

  function reset() {
    if (timer.current) clearInterval(timer.current);
    setMessages([]);
    setBusy(false);
    setStatus("");
    setError("");
  }

  const personaObj = getPersona(persona);

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] max-w-3xl">
      <div className="p-4 border-b border-app space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">AIの性格</span>
          <select className="input w-auto" value={persona} onChange={(e) => setPersona(e.target.value)} disabled={busy}>
            {PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          <span className="text-xs text-muted">{personaObj.hint}</span>
          <select className="input w-auto ml-auto" value={model} onChange={(e) => setModel(e.target.value)} disabled={busy}>
            <option value="">モデル: おまかせ</option>
            {(models || []).map((m) => (
              <option key={m.name} value={m.name}>{m.name}（{m.count}）</option>
            ))}
          </select>
          <button className="btn-ghost border border-app flex items-center gap-1 text-xs" onClick={reset} disabled={busy}>
            <RotateCcw size={14} /> リセット
          </button>
        </div>
        <input
          className="input text-sm"
          placeholder="性格メモ（任意）: 例「語尾に『にゃ』を付ける」「敬語で話す」"
          value={customPersona}
          maxLength={200}
          onChange={(e) => setCustomPersona(e.target.value)}
          disabled={busy}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="text-muted text-sm">
            AI Studio のチャットへようこそ。AI Horde の無料テキスト生成で、選んだ性格のAIと話せます。匿名キューは混み合うことがあるため、返事まで数十秒〜数分かかることがあります。
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                m.role === "user" ? "accent-bg text-white" : "bg-secondary text-primary"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {status && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Loader2 size={14} className="animate-spin" /> {status}
          </div>
        )}
        {error && <div className="card text-sm text-red-400">{error}</div>}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-app flex gap-2">
        <textarea
          className="input resize-none flex-1"
          rows={1}
          placeholder="メッセージを入力..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          disabled={busy}
        />
        <button className="btn flex items-center gap-1" onClick={send} disabled={busy || !input.trim()}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
