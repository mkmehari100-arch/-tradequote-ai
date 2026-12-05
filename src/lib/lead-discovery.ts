import { GoogleGenAI } from "@google/genai";
import { prisma } from "./prisma";
import { logSystemEvent } from "./system-logger";
import { isModelNotFoundError, isQuotaOrRateLimitError } from "./gemini";

const LIVE_APP_URL = "https://tradequote-ai-xi.vercel.app";
const QUOTA_EXHAUSTED_WARNING =
  "Gemini Search daily quota reached — resets tomorrow, or use Import CSV anytime";

export interface DiscoveredLeadCandidate {
  businessName: string;
  contactName: string;
  trade: string;
  area: string;
  phone: string;
  email: string;
  sourceUrl: string | null;
  customPitch: string;
}

export interface DiscoverLeadsResult {
  region: string;
  trade: string;
  discovered: number;
  skippedDuplicates: number;
  warning?: string;
  leads: Array<{
    id: string;
    businessName: string;
    contactName: string;
    trade: string;
    area: string;
    phone: string;
    email: string;
    sourceUrl: string | null;
    scheduledFor: string | null;
    status: string;
    customPitch: string;
    lastContactedAt: string | null;
    createdAt: string;
  }>;
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("44") && digits.length >= 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function extractJsonArray(raw: string): unknown[] {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBracket = candidate.indexOf("[");
  const lastBracket = candidate.lastIndexOf("]");
  if (firstBracket === -1 || lastBracket === -1 || lastBracket <= firstBracket) {
    return [];
  }

  try {
    const parsed = JSON.parse(candidate.slice(firstBracket, lastBracket + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildQuickPitch(lead: {
  businessName: string;
  contactName: string;
  trade: string;
  area: string;
}): string {
  const greeting = lead.contactName || lead.businessName;
  return `Hi ${greeting}, saw your ${lead.trade.toLowerCase()} work around ${lead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\n${LIVE_APP_URL}\n\nCheers,\nTradeQuote AI Team`;
}

function sanitizeDiscoveredPitch(
  rawPitch: string,
  lead: {
    businessName: string;
    contactName: string;
    trade: string;
    area: string;
  }
): string {
  const trimmed = rawPitch.trim();
  if (!trimmed) {
    return buildQuickPitch(lead);
  }

  let cleaned = trimmed
    .replace(/\[Your Name\]/gi, "TradeQuote AI Team")
    .replace(/\[Company\]/gi, "TradeQuote AI")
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

  if (!/TradeQuote AI Team/i.test(cleaned)) {
    cleaned = `${cleaned}\n\nCheers,\nTradeQuote AI Team`;
  }

  return cleaned;
}

export async function discoverUkTradeLeads(params: {
  region: string;
  trade: string;
  limit?: number;
}): Promise<DiscoverLeadsResult> {
  const region = params.region.trim() || "Stretford";
  const trade = params.trade.trim() || "Plumber";
  const limit = Math.max(1, Math.min(20, Number(params.limit) || 5));

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "PASTE_YOUR_KEY_HERE") {
    return {
      region,
      trade,
      discovered: 0,
      skippedDuplicates: 0,
      leads: [],
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const candidateModels = Array.from(
    new Set([primaryModel, "gemini-2.5-flash-lite"])
  );

  const prompt = `Search public UK local business listings (such as Yell, Checkatrade, MyBuilder, TrustATrader, Google Business listings, and independent trade websites) for up to ${limit} real, independent sole-trader or small-team ${trade} businesses operating in ${region}, Greater Manchester, UK.

Prefer independent tradespeople who list a public UK mobile number (07...) or public business email address. Do NOT invent fake businesses or placeholder numbers.

For EACH discovered business, ALSO write a tailored, friendly, zero-fluff WhatsApp/email outreach pitch in "customPitch":
- Address the contact/business by name and reference their ${trade.toLowerCase()} work in ${region} / Greater Manchester.
- Explain in 1-2 punchy sentences how TradeQuote AI turns a 20-second voice note in the van into a branded A4 PDF quote with 20% VAT.
- Include the direct link ${LIVE_APP_URL} inviting them to try 3 free quotes (no card needed).
- Never use placeholders like [Your Name] or [Company].
- Always sign off cleanly as:
Cheers,
TradeQuote AI Team

Return ONLY a valid JSON array (no extra commentary) where each object has:
{
  "businessName": "string",
  "contactName": "string (owner first name if publicly listed, else empty string)",
  "trade": "${trade}",
  "area": "${region}",
  "phone": "string (UK phone/mobile number if listed, else empty string)",
  "email": "string (public email if listed, else empty string)",
  "sourceUrl": "string (public website or listing URL if found, else empty string)",
  "customPitch": "string (tailored outreach message including ${LIVE_APP_URL} and signed Cheers,\\nTradeQuote AI Team)"
}`;

  let rawText = "";
  let modelUsed = candidateModels[0];
  let lastError: unknown = null;
  let allQuotaExhausted = true;

  for (let i = 0; i < candidateModels.length; i += 1) {
    const model = candidateModels[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.25,
        },
      });
      rawText = response.text || "";
      modelUsed = model;
      lastError = null;
      allQuotaExhausted = false;
      break;
    } catch (err) {
      lastError = err;
      const isQuota = isQuotaOrRateLimitError(err);
      const isNotFound = isModelNotFoundError(err);
      if (!isQuota) {
        allQuotaExhausted = false;
      }

      const hasNextModel = i < candidateModels.length - 1;
      if (hasNextModel && (isQuota || isNotFound)) {
        await logSystemEvent({
          severity: "WARN",
          source: "lead-discovery",
          message: `Model ${model} unavailable (${isQuota ? "429/quota" : "404"}) for ${trade} in ${region}; falling back to ${candidateModels[i + 1]}.`,
        });
        continue;
      }
      break;
    }
  }

  if (lastError) {
    const errMsg =
      lastError instanceof Error ? lastError.message : String(lastError);
    await logSystemEvent({
      severity: "WARN",
      source: "lead-discovery",
      message: `Google Search lead discovery failed for ${trade} in ${region}: ${errMsg}`,
    });

    if (allQuotaExhausted || isQuotaOrRateLimitError(lastError)) {
      return {
        region,
        trade,
        discovered: 0,
        skippedDuplicates: 0,
        warning: QUOTA_EXHAUSTED_WARNING,
        leads: [],
      };
    }

    throw lastError;
  }

  const rawItems = extractJsonArray(rawText);
  const candidates: DiscoveredLeadCandidate[] = rawItems
    .map((item) => {
      const rec = item as Record<string, unknown>;
      const businessName = String(rec.businessName ?? "").trim();
      const contactName = String(rec.contactName ?? "").trim();
      const itemTrade = String(rec.trade ?? trade).trim() || trade;
      const itemArea = String(rec.area ?? region).trim() || region;
      return {
        businessName,
        contactName,
        trade: itemTrade,
        area: itemArea,
        phone: String(rec.phone ?? "").trim(),
        email: String(rec.email ?? "").trim(),
        sourceUrl: String(rec.sourceUrl ?? "").trim() || null,
        customPitch: sanitizeDiscoveredPitch(
          String(rec.customPitch ?? ""),
          {
            businessName,
            contactName,
            trade: itemTrade,
            area: itemArea,
          }
        ),
      };
    })
    .filter(
      (c) =>
        c.businessName.length >= 2 &&
        (c.phone.length >= 7 || c.email.includes("@"))
    )
    .slice(0, limit);

  if (candidates.length === 0) {
    await prisma.agentConfig.upsert({
      where: { id: "default" },
      update: { lastDiscoveryRunAt: new Date() },
      create: { id: "default", lastDiscoveryRunAt: new Date() },
    });
    return {
      region,
      trade,
      discovered: 0,
      skippedDuplicates: 0,
      leads: [],
    };
  }

  // Deduplicate against existing GrowthLead rows
  const existingLeads = await prisma.growthLead.findMany({
    select: { businessName: true, phone: true },
  });

  const existingNames = new Set(
    existingLeads.map((l) => l.businessName.trim().toLowerCase())
  );
  const existingPhones = new Set(
    existingLeads
      .map((l) => normalizePhoneDigits(l.phone))
      .filter((p) => p.length >= 9)
  );

  const uniqueNew: DiscoveredLeadCandidate[] = [];
  let skippedDuplicates = 0;

  for (const c of candidates) {
    const nameKey = c.businessName.toLowerCase();
    const phoneKey = normalizePhoneDigits(c.phone);

    if (
      existingNames.has(nameKey) ||
      (phoneKey.length >= 9 && existingPhones.has(phoneKey))
    ) {
      skippedDuplicates += 1;
      continue;
    }

    existingNames.add(nameKey);
    if (phoneKey.length >= 9) existingPhones.add(phoneKey);
    uniqueNew.push(c);
  }

  const createdRows = await Promise.all(
    uniqueNew.map((c) =>
      prisma.growthLead.create({
        data: {
          businessName: c.businessName,
          contactName: c.contactName,
          trade: c.trade,
          area: c.area,
          phone: c.phone,
          email: c.email,
          sourceUrl: c.sourceUrl,
          status: "NEW",
          customPitch: c.customPitch,
        },
      })
    )
  );

  await prisma.agentConfig.upsert({
    where: { id: "default" },
    update: { lastDiscoveryRunAt: new Date() },
    create: { id: "default", lastDiscoveryRunAt: new Date() },
  });

  await logSystemEvent({
    severity: "INFO",
    source: "lead-discovery",
    message: `Discovered ${createdRows.length} new ${trade} leads + pitches in ${region} via ${modelUsed} (${skippedDuplicates} duplicates skipped).`,
  });

  return {
    region,
    trade,
    discovered: createdRows.length,
    skippedDuplicates,
    leads: createdRows.map((l) => ({
      id: l.id,
      businessName: l.businessName,
      contactName: l.contactName,
      trade: l.trade,
      area: l.area,
      phone: l.phone,
      email: l.email,
      sourceUrl: l.sourceUrl,
      scheduledFor: l.scheduledFor ? l.scheduledFor.toISOString() : null,
      status: l.status,
      customPitch: l.customPitch,
      lastContactedAt: l.lastContactedAt ? l.lastContactedAt.toISOString() : null,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
