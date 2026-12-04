"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Mail, MessageSquareText, Phone, Send, Sparkles, X } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const STARTER_QUESTIONS = [
  "How does 20% VAT work?",
  "What's included in Trade Pro?",
  "Can I upload my company logo?",
] as const;

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi there! I'm **TradeQuote Assistant**. Ask me anything about 20-second voice quoting, 20% UK VAT, **Trade Pro (£49/mo)**, or branded A4 PDFs.",
};

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function renderFormattedMessage(content: string) {
  const lines = content.split(/\r?\n/);
  const blocks: Array<
    | { type: "paragraph"; text: string }
    | { type: "list"; items: string[] }
  > = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const bulletMatch = line.match(/^(?:\*|-)\s+(.*)$/);
    if (bulletMatch) {
      const itemText = bulletMatch[1].trim();
      const last = blocks[blocks.length - 1];
      if (last && last.type === "list") {
        last.items.push(itemText);
      } else {
        blocks.push({ type: "list", items: [itemText] });
      }
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, idx) => {
        if (block.type === "list") {
          return (
            <ul key={idx} className="space-y-1.5 pl-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                  />
                  <span>{renderInlineBold(item)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{renderInlineBold(block.text)}</p>;
      })}
    </div>
  );
}

export function SupportChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const msgCounterRef = useRef(0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isLoading) return;

    setErrorMsg(null);
    msgCounterRef.current += 1;
    const userMessage: ChatMessage = {
      id: `user-${msgCounterRef.current}`,
      role: "user",
      content: text.slice(0, 1000),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.id !== "welcome")
        .slice(-12)
        .map(({ role, content }) => ({ role, content }));

      const res = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const data = (await res.json().catch(() => null)) as {
        reply?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.reply) {
        throw new Error(
          data?.error ||
            "Could not reach TradeQuote Assistant right now. Call 0161 531 3204 for immediate help."
        );
      }

      msgCounterRef.current += 1;
      const assistantId = `assistant-${msgCounterRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: data.reply as string,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Something went wrong. Call 0161 531 3204 for human support.";
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage(input);
  }

  const showStarterPills = messages.length <= 1 && !isLoading;

  return (
    <div className="no-print fixed right-4 bottom-20 z-50 flex flex-col items-end md:right-6 md:bottom-6">
      {isOpen && (
        <section
          aria-label="TradeQuote Assistant Chat"
          className="mb-3 flex w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B0F19] shadow-2xl shadow-black/80"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#0E1422] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-[#1B1710] text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0E1422]"
                />
              </div>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-white">
                  TradeQuote Assistant
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Online • UK Trade Concierge
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close TradeQuote Assistant"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#141B2B] text-slate-300 transition hover:border-amber-400/40 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex max-h-[340px] min-h-[240px] flex-col gap-3 overflow-y-auto bg-[#0B0F19] px-4 py-4"
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      isUser
                        ? "rounded-br-sm border border-amber-400/40 bg-[#1F1A10] text-amber-50"
                        : "rounded-bl-sm border border-white/10 bg-[#131926] text-slate-100"
                    }`}
                  >
                    {isUser ? msg.content : renderFormattedMessage(msg.content)}
                  </div>
                </div>
              );
            })}

            {showStarterPills && (
              <div className="mt-1 flex flex-col gap-2">
                <p className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
                  Popular questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => void sendMessage(question)}
                      className="rounded-full border border-amber-400/35 bg-[#161922] px-3 py-1.5 text-left text-xs font-medium text-amber-200 transition hover:border-amber-400/70 hover:bg-[#1F1C14]"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex justify-start">
                <div
                  aria-label="TradeQuote Assistant is typing"
                  className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-white/10 bg-[#131926] px-3.5 py-3"
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.25s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.12s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400" />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-[#231018] px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-white/10 bg-[#090D16] p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#121826] px-3 py-1.5 focus-within:border-amber-400/60 focus-within:ring-1 focus-within:ring-amber-400/30">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder="Ask about VAT, pricing, logos..."
                disabled={isLoading}
                className="w-full bg-transparent py-1 text-sm text-white placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          {/* Human Support Footer */}
          <div className="flex flex-col gap-1.5 border-t border-white/10 bg-[#070A12] px-4 py-2.5 text-[11.5px] text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <a
                href="tel:+441615313204"
                className="inline-flex items-center gap-1.5 font-medium text-amber-300 transition hover:text-amber-200"
              >
                <Phone className="h-3 w-3 shrink-0" />
                <span>0161 531 3204</span>
              </a>
              <a
                href="mailto:crelvantastudio@proton.me"
                className="inline-flex items-center gap-1.5 font-medium text-slate-200 transition hover:text-amber-200 hover:underline underline-offset-2"
              >
                <Mail className="h-3 w-3 shrink-0 text-amber-300/90" />
                <span>crelvantastudio@proton.me</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close TradeQuote Assistant" : "Ask TradeQuote AI"}
        className="group inline-flex items-center gap-2.5 rounded-full border border-amber-400/45 bg-[#0B0F19] px-4 py-2.5 text-sm font-semibold text-white shadow-2xl shadow-black/80 ring-1 ring-amber-400/25 transition hover:border-amber-300/75 hover:bg-[#131926] hover:ring-amber-300/45"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </span>
        <MessageSquareText className="h-4 w-4 text-amber-300 transition group-hover:scale-105" />
        <span>Ask TradeQuote AI</span>
      </button>
    </div>
  );
}
