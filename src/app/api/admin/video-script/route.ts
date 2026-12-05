import { NextResponse } from "next/server";
import { Type, type Schema } from "@google/genai";
import { requireAdminUser } from "@/lib/admin";
import { runGeminiContent } from "@/lib/gemini";

const VIDEO_SCRIPT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    hook: {
      type: Type.STRING,
      description:
        "Punchy 0-5s on-screen hook caption (max 8 words, UK trade English).",
    },
    scene2Caption: {
      type: Type.STRING,
      description:
        "5-10s on-screen caption showing AI splitting Labour, Materials & 20% VAT (max 10 words).",
    },
    scene3Cta: {
      type: Type.STRING,
      description:
        "10-15s on-screen CTA caption (max 8 words, mentioning 3 Free Quotes).",
    },
    voiceover: {
      type: Type.STRING,
      description:
        "Full 15-second UK English voiceover script (~35-45 words) spoken naturally in a van.",
    },
    adCopy: {
      type: Type.STRING,
      description:
        "Ready-to-post TikTok / Instagram Reels / Facebook Video Ad caption with UK trade hashtags.",
    },
  },
  required: ["hook", "scene2Caption", "scene3Cta", "voiceover", "adCopy"],
};

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const trade =
      typeof body.trade === "string" && body.trade.trim()
        ? body.trade.trim()
        : "Manchester Plumber";

    const fallback = {
      hook: "Stop typing quotes at 9pm.",
      scene2Caption: "20-sec voice note → Labour, Materials & 20% VAT",
      scene3Cta: "Try 3 Free Quotes Today",
      voiceover: `Still typing ${trade} quotes on Sunday night? Speak a 20-second voice note in your van. TradeQuote AI splits your labour, materials, and 20% UK VAT into a branded A4 PDF ready for WhatsApp. Try 3 free quotes today.`,
      adCopy: `${trade}s: stop losing your evenings to quote admin. Speak a 20-sec voice note in the van and send a branded A4 PDF with 20% UK VAT straight to WhatsApp. Try 3 free quotes at TradeQuote AI. #UKTrades #${trade.replace(/\s+/g, "")} #ManchesterTrades #TradeQuoteAI`,
    };

    try {
      const res = await runGeminiContent({
        systemInstruction:
          "You are a viral UK short-form video ad strategist for TradeQuote AI (a mobile-first voice-to-PDF quoting app for UK tradespeople). Write punchy, zero-fluff 15-second TikTok/Reels/Facebook Video scripts in natural UK trade English.",
        prompt: `Generate a fresh 15-second vertical video ad script for: ${trade}. Structure it around: Scene 1 (0-5s) pain of typing quotes at 9pm + voice note in the van; Scene 2 (5-10s) AI splitting Labour, Materials & 20% UK VAT; Scene 3 (10-15s) branded A4 PDF sent on WhatsApp + 3 Free Quotes CTA.`,
        responseSchema: VIDEO_SCRIPT_SCHEMA,
        temperature: 0.75,
      });

      if (res?.text) {
        const parsed = JSON.parse(res.text);
        return NextResponse.json({
          hook: String(parsed.hook || fallback.hook),
          scene2Caption: String(parsed.scene2Caption || fallback.scene2Caption),
          scene3Cta: String(parsed.scene3Cta || fallback.scene3Cta),
          voiceover: String(parsed.voiceover || fallback.voiceover),
          adCopy: String(parsed.adCopy || fallback.adCopy),
        });
      }
    } catch {
      // Return crisp fallback if Gemini is unreachable
    }

    return NextResponse.json(fallback);
  } catch (error) {
    console.error("POST /api/admin/video-script error:", error);
    return NextResponse.json(
      { error: "Failed to generate video script." },
      { status: 500 }
    );
  }
}
