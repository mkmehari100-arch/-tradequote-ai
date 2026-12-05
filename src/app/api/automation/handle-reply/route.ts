import { NextResponse } from "next/server";
import { Type, type Schema } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { runGeminiContent } from "@/lib/gemini";
import { logSystemEvent } from "@/lib/system-logger";
import {
  LIVE_APP_URL,
  normalizePhoneDigits,
  verifyAutomationAuth,
} from "@/lib/automation-auth";

const REPLY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    replyText: { type: Type.STRING },
    needsHuman: { type: Type.BOOLEAN },
  },
  required: ["replyText", "needsHuman"],
};

function detectNeedsHuman(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    /\b(call me|phone call|give me a ring|ring me|speak to|talk to a human|live demo)\b/.test(
      lower
    ) ||
    /\b(enterprise|multi-van|fleet|custom quote|custom pricing|team plan|white label)\b/.test(
      lower
    )
  );
}

function sanitizeReplyText(raw: string): string {
  let cleaned = raw
    .trim()
    .replace(/\[Your Name\]/gi, "TradeQuote AI Team")
    .replace(/\[Company\]/gi, "TradeQuote AI")
    .replace(/Michael\s*\(TradeQuote AI\)/gi, "TradeQuote AI Team");

  if (!cleaned.includes(LIVE_APP_URL)) {
    if (/\nCheers,/i.test(cleaned)) {
      cleaned = cleaned.replace(
        /\nCheers,/i,
        `\n\nTry 3 free quotes here (no card needed):\n${LIVE_APP_URL}\n\nCheers,`
      );
    } else {
      cleaned = `${cleaned}\n\nTry 3 free quotes here (no card needed):\n${LIVE_APP_URL}`;
    }
  }

  return cleaned;
}

export async function POST(request: Request) {
  try {
    if (!verifyAutomationAuth(request)) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const channel: "WHATSAPP" | "EMAIL" =
      body.channel === "EMAIL" ? "EMAIL" : "WHATSAPP";

    if (!message) {
      return NextResponse.json(
        { error: "Missing required field: message" },
        { status: 400 }
      );
    }

    const now = new Date();
    let matchedLead = null;

    if (email) {
      matchedLead = await prisma.growthLead.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });
    }

    if (!matchedLead && phone) {
      const targetDigits = normalizePhoneDigits(phone);
      if (targetDigits.length >= 9) {
        const tail = targetDigits.slice(-9);
        const candidates = await prisma.growthLead.findMany({
          where: { phone: { not: "" } },
          select: { id: true, phone: true },
        });
        const found = candidates.find((c) =>
          normalizePhoneDigits(c.phone).endsWith(tail)
        );
        if (found) {
          matchedLead = await prisma.growthLead.findUnique({
            where: { id: found.id },
          });
        }
      }
    }

    if (matchedLead) {
      matchedLead = await prisma.growthLead.update({
        where: { id: matchedLead.id },
        data: {
          status: "REPLIED",
          lastContactedAt: now,
        },
      });
    } else {
      matchedLead = await prisma.growthLead.create({
        data: {
          businessName: email || phone || "Inbound Trade Lead",
          contactName: "",
          trade: "Tradesperson",
          area: "Greater Manchester",
          phone,
          email,
          status: "REPLIED",
          lastContactedAt: now,
        },
      });
    }

    const heuristicNeedsHuman = detectNeedsHuman(message);
    let replyText = `Thanks for getting back to us! TradeQuote AI turns a 20-second voice note in the van into a branded A4 PDF quote with 20% UK VAT — you can try 3 free quotes right now (no card needed) here:\n${LIVE_APP_URL}\n\nTrade Pro is £49/month for unlimited quotes, custom logo branding & 3 designer PDF themes.${
      heuristicNeedsHuman
        ? " I've also flagged this for our team to follow up with you directly."
        : ""
    }\n\nCheers,\nTradeQuote AI Team`;
    let needsHuman = heuristicNeedsHuman;

    try {
      const aiRes = await runGeminiContent({
        systemInstruction: `You are the UK sales & support assistant for TradeQuote AI (${LIVE_APP_URL}).
Product facts:
- Voice-note to branded A4 PDF quote app built for UK tradespeople (plumbers, electricians, gas engineers, roofers, builders).
- Auto-splits Labour, Materials, Callout & 20% UK VAT in GBP (£).
- 3 free quotes to try (no card needed).
- Trade Pro is £49/month (cancel anytime) for unlimited AI quotes, custom logo, 3 designer A4 PDF themes, and quote pipeline tracking.
Rules:
- Keep replies concise, friendly, and down-to-earth UK trade English (max 80 words).
- Always include the direct link ${LIVE_APP_URL}.
- Never use bracketed placeholders like [Your Name] or [Company].
- Always sign off cleanly as:
Cheers,
TradeQuote AI Team
- Set needsHuman to true ONLY if they explicitly request a phone call, live demo call, custom enterprise/multi-van pricing, or ask to speak to a human.`,
        prompt: `Channel: ${channel}
Lead Business: ${matchedLead.businessName}
Lead Contact: ${matchedLead.contactName || "Unknown"}
Lead Trade: ${matchedLead.trade}
Lead Area: ${matchedLead.area}
Inbound Message: "${message}"

Write the best helpful reply and indicate whether human follow-up is needed.`,
        responseSchema: REPLY_SCHEMA,
        temperature: 0.4,
      });

      if (aiRes?.text) {
        const parsed = JSON.parse(aiRes.text) as {
          replyText?: string;
          needsHuman?: boolean;
        };
        if (parsed.replyText?.trim()) {
          replyText = sanitizeReplyText(parsed.replyText);
        }
        needsHuman = Boolean(parsed.needsHuman) || heuristicNeedsHuman;
      }
    } catch (aiErr) {
      await logSystemEvent({
        severity: "WARN",
        source: "/api/automation/handle-reply",
        message: `Fallback reply used for lead ${matchedLead.id}: ${
          aiErr instanceof Error ? aiErr.message : String(aiErr)
        }`,
      });
    }

    await logSystemEvent({
      severity: needsHuman ? "WARN" : "INFO",
      source: "/api/automation/handle-reply",
      message: `${channel} reply from ${matchedLead.businessName} (${
        phone || email || matchedLead.id
      }): "${message.slice(0, 140)}" -> needsHuman=${needsHuman}`,
    });

    return NextResponse.json({
      leadId: matchedLead.id,
      replyText,
      needsHuman,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Handle reply failed";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/automation/handle-reply",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
