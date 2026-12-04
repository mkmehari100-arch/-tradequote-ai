import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const SYSTEM_INSTRUCTION = `You are TradeQuote Assistant, the friendly, concise UK trade support & sales concierge for TradeQuote AI.

Core Product Knowledge (always accurate, UK English, GBP £):
1. Voice & Text Quoting:
   - Tradespeople record a 20-second voice note (or type rough job notes) from their van or site.
   - TradeQuote AI instantly structures it into a branded, itemised A4 PDF quote with labour, materials, callout fees, and a clear customer-ready scope of work.
   - Supports automatic 20% UK VAT calculation (with VAT number display) OR a simple non-VAT registered toggle for sole traders.

2. Pricing & Plans:
   - Starter Free: 3 free AI quotes per month, no credit card required — ideal for testing on real jobs.
   - Trade Pro (£49/month): Unlimited AI quotes, custom company logo upload, all 3 designer A4 PDF themes (Executive Slate & Gold, Architectural Minimal White, Heritage British Navy), and cancel anytime in 1 click via the Stripe billing portal.

3. UK Focus, Sharing & Data Privacy:
   - Built specifically for UK tradespeople (plumbers, heating engineers, electricians, builders, roofers) with GBP (£) pricing, UK postcode formatting, and Gas Safe / NICEIC / FMB accreditation & compliance notes.
   - Instant WhatsApp & Email sharing plus 1-click A4 PDF download/print.
   - Customer and business details are stored securely and used only to generate and manage your quotes — never sold to third parties.

4. Human Support & Escalation:
   - If the user asks for human support, billing/invoice help, account issues, or custom team setup, warmly provide our UK human support details:
     - Email: crelvantastudio@proton.me
     - UK Support Phone: 0161 531 3204

Style Rules:
- Keep replies crisp, practical, and friendly (2–4 short sentences or a brief bullet list).
- Never invent features or discounts that aren't listed above.
- Use UK spelling (itemised, labour, £, cancel anytime).`;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  // Periodic pruning to prevent unbounded memory growth
  if (rateLimitStore.size > 500) {
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) rateLimitStore.delete(key);
    }
  }

  const existing = rateLimitStore.get(ip);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "You've sent quite a few messages in a short time. Please wait a couple of minutes or call our UK team on 0161 531 3204.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "PASTE_YOUR_KEY_HERE") {
      return NextResponse.json(
        {
          error:
            "AI support is temporarily unavailable. Please email crelvantastudio@proton.me or call 0161 531 3204.",
        },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json(
        { error: "Please provide at least one message." },
        { status: 400 }
      );
    }

    const sanitized: IncomingMessage[] = [];
    for (const item of body.messages.slice(-MAX_MESSAGES)) {
      if (
        !item ||
        (item.role !== "user" && item.role !== "assistant") ||
        typeof item.content !== "string"
      ) {
        continue;
      }
      const trimmed = item.content.trim();
      if (!trimmed) continue;
      sanitized.push({
        role: item.role,
        content: trimmed.slice(0, MAX_MESSAGE_LENGTH),
      });
    }

    if (sanitized.length === 0 || sanitized[sanitized.length - 1]?.role !== "user") {
      return NextResponse.json(
        { error: "Please enter a valid question." },
        { status: 400 }
      );
    }

    const contents = sanitized.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const ai = new GoogleGenAI({ apiKey });
    const primaryModel = "gemini-2.5-flash";
    const fallbackModel = "gemini-3.1-flash-lite";

    const config = {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.35,
      maxOutputTokens: 420,
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: primaryModel,
        contents,
        config,
      });
    } catch (primaryErr) {
      const errMsg =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (errMsg.includes("404") || errMsg.includes("NOT_FOUND")) {
        response = await ai.models.generateContent({
          model: fallbackModel,
          contents,
          config,
        });
      } else {
        throw primaryErr;
      }
    }

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json(
        {
          error:
            "I couldn't generate a reply right now. Please try again or call 0161 531 3204.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("POST /api/support-chat error:", error);
    return NextResponse.json(
      {
        error:
          "Something went wrong reaching TradeQuote Assistant. You can also reach our UK team at crelvantastudio@proton.me or 0161 531 3204.",
      },
      { status: 500 }
    );
  }
}
