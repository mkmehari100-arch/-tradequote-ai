"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquareText, Send, Sparkles, X, Phone } from "lucide-react";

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
    "Hi there! I'm TradeQuote Assistant. Ask me anything about 20-second voice quoting, 20% UK VAT, Trade Pro (£49/mo), or branded A4 PDFs.",
};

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
    <div className="no-print fixed right-4 bottom-20 z-40 flex flex-col items-end md:right-6 md:bottom-6">
      {isOpen && (
        <section
          aria-label="TradeQuote Assistant Chat"
          className="glass-panel-elevated mb-3 flex w-[calc(100vw-2rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-amber-400/25 bg-[#080C15]/95 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.92)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#0C1220] via-[#111827] to-[#0C1220] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0C1220]"
                />
              </div>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-slate-100">
                  TradeQuote Assistant
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-400/90">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Online • UK Trade Concierge
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close TradeQuote Assistant"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-400 transition hover:border-amber-400/30 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex max-h-[340px] min-h-[240px] flex-col gap-3 overflow-y-auto px-4 py-4"
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "rounded-br-sm border border-amber-400/35 bg-gradient-to-br from-amber-400/20 to-amber-500/10 text-amber-50"
                        : "rounded-bl-sm border border-white/10 bg-white/[0.04] text-slate-200"
                    }`}
                  >
                    {msg.content}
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
                      className="rounded-full border border-amber-400/30 bg-amber-400/[0.07] px-3 py-1.5 text-left text-xs font-medium text-amber-200 transition hover:border-amber-400/60 hover:bg-amber-400/15"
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
                  className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.04] px-3.5 py-3"
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.25s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.12s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400" />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-white/10 bg-[#06090F]/80 p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 focus-within:border-amber-400/50 focus-within:ring-1 focus-within:ring-amber-400/30">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder="Ask about VAT, pricing, logos..."
                disabled={isLoading}
                className="w-full bg-transparent py-1 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-60"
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
          <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#05070C] px-4 py-2.5 text-[11px] text-slate-400">
            <a
              href="tel:01615313204"
              className="inline-flex items-center gap-1.5 font-medium text-amber-300/90 transition hover:text-amber-200"
            >
              <Phone className="h-3 w-3" />
              Contact Human Support (0161 531 3204)
            </a>
            <a
              href="mailto:crelvantastudio@proton.me"
              className="text-slate-400 underline-offset-2 transition hover:text-slate-200 hover:underline"
            >
              Email
            </a>
          </div>
        </section>
      )}

      {/* Floating Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close TradeQuote Assistant" : "Ask TradeQuote AI"}
        className="group inline-flex items-center gap-2.5 rounded-full border border-amber-400/40 bg-[#0A0F1A]/90 px-4 py-2.5 text-sm font-semibold text-slate-100 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.85)] ring-1 ring-amber-400/25 backdrop-blur-xl transition hover:border-amber-300/70 hover:bg-[#101829] hover:ring-amber-300/45"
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
