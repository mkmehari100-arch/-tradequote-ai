import { Type, type Schema } from "@google/genai";
import { prisma } from "./prisma";
import { runGeminiContent } from "./gemini";
import { logSystemEvent } from "./system-logger";
import { discoverUkTradeLeads } from "./lead-discovery";

const CAMPAIGN_BATCH_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    campaigns: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          channel: {
            type: Type.STRING,
            enum: [
              "FACEBOOK_AD",
              "GOOGLE_AD",
              "LOCAL_GROUP",
              "WHATSAPP_TEMPLATE",
            ],
          },
          headline: { type: Type.STRING },
          bodyCopy: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
        },
        required: ["channel", "headline", "bodyCopy", "targetAudience"],
      },
    },
  },
  required: ["campaigns"],
};

const FALLBACK_CAMPAIGNS = [
  {
    channel: "FACEBOOK_AD",
    headline: "Stop Writing Quotes on Sunday Night — Speak It in 20 Seconds",
    bodyCopy:
      "UK plumbers, sparkies & builders: record a quick voice note in the van and TradeQuote AI turns it into a branded A4 PDF with 20% VAT & itemised Labour/Materials. Try 2 free quotes right now — no card needed.",
    targetAudience:
      "UK Self-Employed Tradespeople (Plumbers, Heating Engineers, Electricians, Builders) • Manchester, Bristol, Leeds • Ages 25–58",
  },
  {
    channel: "GOOGLE_AD",
    headline: "UK Trade Quote App | Voice to Branded A4 PDF in 20s",
    bodyCopy:
      "Built for Gas Safe, NICEIC & FMB trades. Auto-split Labour, Materials, Callout & 20% UK VAT. Send via WhatsApp before leaving site. Start Free.",
    targetAudience:
      "Search Intent: 'quoting app for UK plumbers', 'electrician quote template UK', 'builder estimate app GBP'",
  },
  {
    channel: "LOCAL_GROUP",
    headline: "Any Manchester trades fed up spending evenings on quotes?",
    bodyCopy:
      "Built a simple UK tool called TradeQuote AI after watching mates lose 5+ hours a week typing up estimates in Word. You speak a 20-second voice note in the van and it spits out a clean A4 PDF with your logo & 20% VAT ready for WhatsApp. Happy to give local Manchester trades free demo access to test it.",
    targetAudience:
      "Greater Manchester Tradespeople Facebook Groups, Local Builders & Plumbers Networks (Chorlton, Didsbury, Salford, Stockport)",
  },
  {
    channel: "WHATSAPP_TEMPLATE",
    headline: "Quick 20-Second Quote Tool for UK Trades",
    bodyCopy:
      "Hi [Name], saw your van/profile in [Area] — quick question: how long do you spend typing up quotes in the evening? We built TradeQuote AI for UK [Trade]s: speak a 20-sec voice note and get a branded A4 PDF with 20% VAT ready to WhatsApp straight to the customer. Fancy trying 2 free quotes (no signup)?",
    targetAudience:
      "Direct WhatsApp outreach to local UK sole traders & small trade firms (1–5 vans)",
  },
];

async function sendLifecycleEmailViaResend(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) return false;

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "TradeQuote AI <hello@tradequoteai.co.uk>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function generateCampaignBatch(
  focus = "Greater Manchester & UK Plumbers, Electricians, Builders & Roofers"
) {
  let generatedItems = FALLBACK_CAMPAIGNS;

  try {
    const aiRes = await runGeminiContent({
      systemInstruction:
        "You are a high-converting UK B2B SaaS growth marketer for TradeQuote AI (£49/mo Trade Pro, 3 free quotes/mo, voice-to-A4-PDF quoting app for UK tradespeople). Always use authentic, down-to-earth UK trade English (van, sparky, Gas Safe, NICEIC, GBP £, 20% VAT, WhatsApp). Return exactly 4 campaigns covering FACEBOOK_AD, GOOGLE_AD, LOCAL_GROUP, and WHATSAPP_TEMPLATE.",
      prompt: `Generate 4 fresh, high-converting UK trade marketing creatives tailored for: ${focus}. Focus on saving Sunday evening admin and winning jobs faster by quoting from the van.`,
      responseSchema: CAMPAIGN_BATCH_SCHEMA,
      temperature: 0.65,
    });

    if (aiRes?.text) {
      const parsed = JSON.parse(aiRes.text);
      if (Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0) {
        generatedItems = parsed.campaigns.slice(0, 4).map(
          (c: {
            channel?: string;
            headline?: string;
            bodyCopy?: string;
            targetAudience?: string;
          }) => ({
            channel:
              c.channel === "FACEBOOK_AD" ||
              c.channel === "GOOGLE_AD" ||
              c.channel === "LOCAL_GROUP" ||
              c.channel === "WHATSAPP_TEMPLATE"
                ? c.channel
                : "FACEBOOK_AD",
            headline: String(c.headline ?? "").trim(),
            bodyCopy: String(c.bodyCopy ?? "").trim(),
            targetAudience: String(c.targetAudience ?? "").trim(),
          })
        );
      }
    }
  } catch (err) {
    await logSystemEvent({
      severity: "WARN",
      source: "growth-agent/campaigns",
      message: `Fallback campaigns used: ${
        err instanceof Error ? err.message : String(err)
      }`,
    });
  }

  const created = await Promise.all(
    generatedItems.map((item) =>
      prisma.marketingCampaign.create({
        data: {
          channel: item.channel,
          headline: item.headline,
          bodyCopy: item.bodyCopy,
          targetAudience: item.targetAudience,
          status: "READY",
        },
      })
    )
  );

  return created;
}

export async function generateLeadPitch(lead: {
  businessName: string;
  contactName?: string;
  trade: string;
  area?: string;
}): Promise<string> {
  const LIVE_APP_URL = "https://tradequote-ai-xi.vercel.app";
  const area = lead.area || "Greater Manchester";
  const fallback = `Hi ${lead.contactName || lead.businessName}, saw your ${lead.trade.toLowerCase()} work around ${area} — quick one from Manchester. We built TradeQuote AI to turn a 20-second voice note in the van into a branded A4 PDF quote with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\n${LIVE_APP_URL}\n\nCheers,\nTradeQuote AI Team`;

  const sanitizePitch = (raw: string): string => {
    let cleaned = raw
      .trim()
      .replace(/\[Your Name\]/gi, "TradeQuote AI Team")
      .replace(/Michael\s*\(TradeQuote AI\)/gi, "TradeQuote AI Team");

    if (!cleaned.includes(LIVE_APP_URL)) {
      if (/\nCheers,/i.test(cleaned)) {
        cleaned = cleaned.replace(
          /\nCheers,/i,
          `\n\nTry 3 free quotes (no card needed):\n${LIVE_APP_URL}\n\nCheers,`
        );
      } else {
        cleaned = `${cleaned}\n\nTry 3 free quotes (no card needed):\n${LIVE_APP_URL}`;
      }
    }

    return cleaned;
  };

  try {
    const res = await runGeminiContent({
      systemInstruction:
        "You write short, friendly, zero-fluff UK WhatsApp/email cold outreach messages for TradeQuote AI. Address the contact/business by name and reference their trade and Greater Manchester area naturally. Explain in 1–2 punchy sentences how TradeQuote AI turns a 20-second voice note in the van into a branded A4 PDF quote with 20% VAT. Always include the direct clickable link https://tradequote-ai-xi.vercel.app inviting them to try 3 free quotes right away (no card needed). Never use bracketed placeholders like [Your Name] or [Company], and always sign off cleanly as:\nCheers,\nTradeQuote AI Team",
      prompt: `Write a personalised outreach pitch for:\nBusiness: ${lead.businessName}\nContact: ${lead.contactName || "Owner"}\nTrade: ${lead.trade}\nArea: ${area}\n\nRequirements:\n- Address the contact/business by name and reference their trade and Greater Manchester area.\n- Explain in 1–2 punchy sentences how TradeQuote AI turns a 20-second voice note in the van into a branded A4 PDF quote with 20% VAT.\n- Include the direct clickable link https://tradequote-ai-xi.vercel.app inviting them to try 3 free quotes right away (no card needed).\n- Never use bracketed placeholders like [Your Name] or [Company], and always sign off cleanly as:\nCheers,\nTradeQuote AI Team`,
      temperature: 0.55,
    });
    return sanitizePitch(res?.text || fallback);
  } catch {
    return sanitizePitch(fallback);
  }
}

export interface GrowthAgentRunSummary {
  triggerSource: string;
  nudgedFirstQuote: number;
  upgradeOffersQueued: number;
  emailsSentViaResend: number;
  campaignsGenerated: number;
  leadsDiscovered: number;
  ranAt: string;
}

export async function runGrowthAgent(
  triggerSource = "CRON"
): Promise<GrowthAgentRunSummary> {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  let nudgedFirstQuote = 0;
  let upgradeOffersQueued = 0;
  let emailsSentViaResend = 0;
  let campaignsGenerated = 0;
  let leadsDiscovered = 0;

  // 1. Identify users stuck at 0 quotes after 24h -> NUDGE_FIRST_QUOTE
  const stuckUsers = await prisma.user.findMany({
    where: {
      freeQuotesUsed: 0,
      lifecycleStage: "ONBOARDED",
      createdAt: { lt: twentyFourHoursAgo },
    },
    select: { id: true, email: true },
    take: 50,
  });

  for (const u of stuckUsers) {
    const sent = await sendLifecycleEmailViaResend({
      to: u.email,
      subject: "Try your first 20-second voice quote in TradeQuote AI",
      text: `Hi,\n\nYou signed up for TradeQuote AI yesterday — tap 'Record Voice Note' on your phone after your next job visit and watch it build a branded A4 PDF quote with 20% UK VAT in seconds.\n\nLog in anytime to try your 3 free quotes.\n\nCheers,\nTradeQuote AI`,
    });
    if (sent) emailsSentViaResend += 1;

    await prisma.user.update({
      where: { id: u.id },
      data: {
        lifecycleStage: "NUDGE_FIRST_QUOTE",
        lastLifecycleEmailAt: now,
      },
    });
    nudgedFirstQuote += 1;
  }

  // 2. Identify active FREE users at >= 2 quotes -> UPGRADE_OFFER
  const hotFreeUsers = await prisma.user.findMany({
    where: {
      plan: "FREE",
      freeQuotesUsed: { gte: 2 },
      lifecycleStage: { not: "UPGRADE_OFFER" },
    },
    select: { id: true, email: true, freeQuotesUsed: true },
    take: 50,
  });

  for (const u of hotFreeUsers) {
    const sent = await sendLifecycleEmailViaResend({
      to: u.email,
      subject: "Unlock unlimited AI quotes with Trade Pro (£49/mo)",
      text: `Hi,\n\nYou've already generated ${u.freeQuotesUsed} quotes in TradeQuote AI! Upgrade to Trade Pro (£49/month) for unlimited AI voice & text quotes, 3 designer A4 PDF themes, custom logo branding, and full quote pipeline tracking.\n\nOne extra won job pays for the entire year.\n\nCheers,\nTradeQuote AI`,
    });
    if (sent) emailsSentViaResend += 1;

    await prisma.user.update({
      where: { id: u.id },
      data: {
        lifecycleStage: "UPGRADE_OFFER",
        lastLifecycleEmailAt: now,
      },
    });
    upgradeOffersQueued += 1;
  }

  // 3. Auto-replenish MarketingCampaigns if READY count < 4
  const readyCampaignCount = await prisma.marketingCampaign.count({
    where: { status: "READY" },
  });

  if (readyCampaignCount < 4) {
    const batch = await generateCampaignBatch();
    campaignsGenerated = batch.length;
  }

  // 4. Autonomous UK Lead Discovery (if enabled in AgentConfig)
  const agentConfig = await prisma.agentConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  if (agentConfig.autoDiscoverEnabled) {
    const regions = agentConfig.targetRegions
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const trades = agentConfig.targetTrades
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const dayIndex = Math.floor(now.getTime() / (24 * 60 * 60 * 1000));
    const region =
      regions.length > 0 ? regions[dayIndex % regions.length] : "Stretford";
    const trade =
      trades.length > 0 ? trades[dayIndex % trades.length] : "Plumber";

    try {
      const discovery = await discoverUkTradeLeads({
        region,
        trade,
        limit: Math.min(agentConfig.dailyLeadTarget, 10),
      });
      leadsDiscovered = discovery.discovered;
    } catch (err) {
      await logSystemEvent({
        severity: "WARN",
        source: "growth-agent/discovery",
        message: `Auto lead discovery skipped: ${
          err instanceof Error ? err.message : String(err)
        }`,
      });
    }
  }

  // 5. Record INFO heartbeat into SystemLog
  const summary: GrowthAgentRunSummary = {
    triggerSource,
    nudgedFirstQuote,
    upgradeOffersQueued,
    emailsSentViaResend,
    campaignsGenerated,
    leadsDiscovered,
    ranAt: now.toISOString(),
  };

  await logSystemEvent({
    severity: "INFO",
    source: "growth-agent/heartbeat",
    message: `Growth Agent run (${triggerSource}) completed: ${nudgedFirstQuote} nudges, ${upgradeOffersQueued} upgrade offers, ${campaignsGenerated} ads generated, ${leadsDiscovered} local leads discovered, ${emailsSentViaResend} Resend emails sent.`,
  });

  return summary;
}
