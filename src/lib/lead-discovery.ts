import { GoogleGenAI } from "@google/genai";
import { prisma } from "./prisma";
import { logSystemEvent } from "./system-logger";

export interface DiscoveredLeadCandidate {
  businessName: string;
  contactName: string;
  trade: string;
  area: string;
  phone: string;
  email: string;
  sourceUrl: string | null;
}

export interface DiscoverLeadsResult {
  region: string;
  trade: string;
  discovered: number;
  skippedDuplicates: number;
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
  return `Hi ${greeting}, saw ${lead.businessName} covering ${lead.area} for ${lead.trade} work. Quick question — how many evenings a week do you lose typing up quotes? We built TradeQuote AI for UK ${lead.trade}s: speak a 20-second voice note in the van and get a branded A4 PDF with 20% VAT ready to WhatsApp straight to your customer. Fancy testing 2 free quotes (no signup)?`;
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
  const fallbackModel = "gemini-3.1-flash-lite";

  const prompt = `Search public UK local business listings (such as Yell, Checkatrade, MyBuilder, TrustATrader, Google Business listings, and independent trade websites) for up to ${limit} real, independent sole-trader or small-team ${trade} businesses operating in ${region}, Greater Manchester, UK.

Prefer independent tradespeople who list a public UK mobile number (07...) or public business email address. Do NOT invent fake businesses or placeholder numbers.

Return ONLY a valid JSON array (no extra commentary) where each object has:
{
  "businessName": "string",
  "contactName": "string (owner first name if publicly listed, else empty string)",
  "trade": "${trade}",
  "area": "${region}",
  "phone": "string (UK phone/mobile number if listed, else empty string)",
  "email": "string (public email if listed, else empty string)",
  "sourceUrl": "string (public website or listing URL if found, else empty string)"
}`;

  let rawText = "";
  try {
    const response = await ai.models.generateContent({
      model: primaryModel,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.2,
      },
    });
    rawText = response.text || "";
  } catch (primaryErr) {
    const errMsg =
      primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    if (
      primaryModel !== fallbackModel &&
      (errMsg.includes("404") || errMsg.includes("NOT_FOUND"))
    ) {
      const response = await ai.models.generateContent({
        model: fallbackModel,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.2,
        },
      });
      rawText = response.text || "";
    } else {
      await logSystemEvent({
        severity: "WARN",
        source: "lead-discovery",
        message: `Google Search lead discovery failed for ${trade} in ${region}: ${errMsg}`,
      });
      throw primaryErr;
    }
  }

  const rawItems = extractJsonArray(rawText);
  const candidates: DiscoveredLeadCandidate[] = rawItems
    .map((item) => {
      const rec = item as Record<string, unknown>;
      return {
        businessName: String(rec.businessName ?? "").trim(),
        contactName: String(rec.contactName ?? "").trim(),
        trade: String(rec.trade ?? trade).trim() || trade,
        area: String(rec.area ?? region).trim() || region,
        phone: String(rec.phone ?? "").trim(),
        email: String(rec.email ?? "").trim(),
        sourceUrl: String(rec.sourceUrl ?? "").trim() || null,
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
          customPitch: buildQuickPitch(c),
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
    message: `Discovered ${createdRows.length} new ${trade} leads in ${region} (${skippedDuplicates} duplicates skipped).`,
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
