import { NextResponse } from "next/server";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { prisma } from "@/lib/prisma";
import {
  getCurrentUser,
  getGuestQuoteCount,
  setGuestQuoteCount,
} from "@/lib/auth";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import { logSystemEvent } from "@/lib/system-logger";
import {
  FREE_QUOTES_LIMIT,
  GUEST_QUOTES_LIMIT,
  type BusinessSettingsData,
  type GeneratedQuotePayload,
  type LineItem,
  type LineItemCategory,
} from "@/lib/types";

const QUOTE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    customerName: {
      type: Type.STRING,
      description:
        "Customer full name if mentioned in the notes/audio, otherwise empty string.",
    },
    customerAddress: {
      type: Type.STRING,
      description:
        "Customer site address and UK postcode if mentioned, otherwise empty string.",
    },
    customerEmail: {
      type: Type.STRING,
      description: "Customer email address if mentioned, otherwise empty string.",
    },
    customerPhone: {
      type: Type.STRING,
      description:
        "Customer UK phone/mobile number if mentioned, otherwise empty string.",
    },
    jobTitle: {
      type: Type.STRING,
      description:
        "Concise, professional UK trade job title (e.g. 'Combi Boiler Replacement & System Flush').",
    },
    scopeSummary: {
      type: Type.STRING,
      description:
        "2-4 sentences rewriting the rough site notes or voice transcript into a polite, clear, professional UK English scope of work.",
    },
    lineItems: {
      type: Type.ARRAY,
      description:
        "Itemised breakdown of labour, materials, callout fees, and other costs in GBP (£).",
      items: {
        type: Type.OBJECT,
        properties: {
          description: {
            type: Type.STRING,
            description:
              "Clear item description in UK English. Flag any estimated assumptions clearly (e.g. '(est.)').",
          },
          category: {
            type: Type.STRING,
            enum: ["Labour", "Materials", "Callout", "Other"],
            description: "Cost category.",
          },
          quantity: {
            type: Type.NUMBER,
            description: "Numeric quantity (e.g. 1, 2, 4.5).",
          },
          unitPrice: {
            type: Type.NUMBER,
            description: "Unit price in GBP (£), excluding VAT if VAT registered.",
          },
        },
        required: ["description", "category", "quantity", "unitPrice"],
      },
    },
  },
  required: [
    "customerName",
    "customerAddress",
    "customerEmail",
    "customerPhone",
    "jobTitle",
    "scopeSummary",
    "lineItems",
  ],
};

function defaultUnitForCategory(
  category: LineItemCategory,
  description: string
): string {
  switch (category) {
    case "Labour":
      return /\bdays?\b/i.test(description) ? "days" : "hrs";
    case "Callout":
      return "visit";
    case "Materials":
    case "Other":
    default:
      return "unit";
  }
}

function normalizeCategory(raw: unknown): LineItemCategory {
  switch (String(raw ?? "").toLowerCase()) {
    case "labour":
      return "Labour";
    case "materials":
      return "Materials";
    case "callout":
      return "Callout";
    default:
      return "Other";
  }
}

function sanitizeMimeType(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() || "audio/webm";
  const supported = new Set([
    "audio/webm",
    "audio/mp4",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/wav",
    "audio/aac",
    "audio/flac",
  ]);
  return supported.has(base) ? base : "audio/webm";
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "PASTE_YOUR_KEY_HERE") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured in .env. Please add a valid Google AI Studio key.",
        },
        { status: 500 }
      );
    }

    const user = await getCurrentUser();
    let guestUsed = 0;

    if (user) {
      if (user.plan === "FREE" && user.freeQuotesUsed >= FREE_QUOTES_LIMIT) {
        return NextResponse.json(
          {
            error: "FREE_LIMIT_REACHED",
            message: `You have used all ${FREE_QUOTES_LIMIT} free AI quotes. Upgrade to Trade Pro (£49/mo) for unlimited quotes.`,
            used: user.freeQuotesUsed,
            limit: FREE_QUOTES_LIMIT,
          },
          { status: 402 }
        );
      }
    } else {
      guestUsed = await getGuestQuoteCount();
      if (guestUsed >= GUEST_QUOTES_LIMIT) {
        return NextResponse.json(
          {
            error: "GUEST_LIMIT_REACHED",
            message: `You've used both free demo quotes. Create a free TradeQuote AI account to continue.`,
            used: guestUsed,
            limit: GUEST_QUOTES_LIMIT,
          },
          { status: 403 }
        );
      }
    }

    const body = await request.json();
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const rawAudio =
      typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
    const rawMime =
      typeof body.mimeType === "string" ? body.mimeType.trim() : "audio/webm";

    if (!notes && !rawAudio) {
      return NextResponse.json(
        { error: "Please provide either rough job notes or a voice recording." },
        { status: 400 }
      );
    }

    let settings: Partial<BusinessSettingsData> = body.businessSettings ?? {};
    if (!settings.companyName && user) {
      const dbSettings = await prisma.businessSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          ...DEFAULT_BUSINESS_SETTINGS,
          email: user.email,
        },
      });
      settings = {
        ...dbSettings,
        pdfTheme:
          dbSettings.pdfTheme === "minimal" || dbSettings.pdfTheme === "heritage"
            ? dbSettings.pdfTheme
            : "executive",
        updatedAt: dbSettings.updatedAt.toISOString(),
      };
    } else if (!settings.companyName) {
      settings = DEFAULT_BUSINESS_SETTINGS;
    }

    const vatContext = settings.vatRegistered
      ? `The business IS UK VAT registered (20% standard rate, VAT No: ${settings.vatNumber || "pending"}). All unitPrice values MUST be net (excluding VAT) because 20% VAT is added separately on the quote summary.`
      : `The business is NOT VAT registered. All unitPrice values should be final GBP (£) prices with no separate VAT added.`;

    const systemInstruction = `You are TradeQuote AI, an expert UK trade estimating assistant helping "${settings.companyName || "a UK trade business"}" turn rough job notes or spoken site voice memos into clear, professional, itemised customer quotes.

Rules:
1. Always use UK English spelling and terminology (itemised, labour, metre, callout, commissioning, rubbish/waste removal, Gas Safe, NICEIC, etc.) and UK GBP (£) pricing conventions.
2. ${vatContext}
3. Extract any customer details (customerName, customerAddress, customerEmail, customerPhone) mentioned in the notes or audio. Leave any unmentioned customer field as an empty string "".
4. Write a concise, professional UK trade jobTitle and a polite, clear 2–4 sentence scopeSummary suitable to send directly to a homeowner or commercial client.
5. Split costs cleanly into lineItems across categories: "Labour", "Materials", "Callout", and "Other".
6. If exact prices are mentioned, use them accurately. If a lump sum or rough job description is given without exact prices, estimate realistic current UK trade quantities and unit prices in GBP (£) and clearly flag any estimated assumption in the description (e.g., "(est. — subject to site check)").
7. Ensure every lineItem has a positive numeric quantity and non-negative numeric unitPrice. Never return markdown or prose outside the JSON schema.`;

    const parts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [];

    if (rawAudio) {
      const cleanedBase64 = rawAudio.includes(",")
        ? rawAudio.split(",")[1]
        : rawAudio;
      parts.push({
        inlineData: {
          data: cleanedBase64,
          mimeType: sanitizeMimeType(rawMime),
        },
      });
    }

    const userPrompt = rawAudio
      ? notes
        ? `Listen carefully to the tradesperson's voice recording above and combine it with these written notes to generate the structured UK trade quote:\n\n${notes}`
        : "Listen carefully to the tradesperson's voice recording above and extract the complete structured UK trade quote."
      : `Turn these rough UK tradesperson job notes into a structured, itemised quote:\n\n${notes}`;

    parts.push({ text: userPrompt });

    const ai = new GoogleGenAI({ apiKey });
    const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const fallbackModel = "gemini-3.1-flash-lite";

    const requestConfig = {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: QUOTE_RESPONSE_SCHEMA,
      temperature: 0.2,
    };

    let response;
    let modelUsed = primaryModel;
    try {
      response = await ai.models.generateContent({
        model: primaryModel,
        contents: [{ role: "user", parts }],
        config: requestConfig,
      });
    } catch (primaryErr) {
      const errMsg =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (
        primaryModel !== fallbackModel &&
        (errMsg.includes("404") || errMsg.includes("NOT_FOUND"))
      ) {
        modelUsed = fallbackModel;
        response = await ai.models.generateContent({
          model: fallbackModel,
          contents: [{ role: "user", parts }],
          config: requestConfig,
        });
      } else {
        throw primaryErr;
      }
    }

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText);

    const normalizedLineItems: LineItem[] = Array.isArray(parsed.lineItems)
      ? parsed.lineItems.map(
          (
            item: {
              description?: unknown;
              category?: unknown;
              quantity?: unknown;
              unitPrice?: unknown;
            },
            index: number
          ) => {
            const category = normalizeCategory(item.category);
            const quantity = Number(item.quantity);
            const unitPrice = Number(item.unitPrice);
            const safeQty =
              Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
            const safePrice =
              Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;

            const description = String(item.description ?? "").trim();

            return {
              id: `ai-${Date.now()}-${index}`,
              description,
              category,
              quantity: safeQty,
              unit: defaultUnitForCategory(category, description),
              unitPrice: Number(safePrice.toFixed(2)),
              total: Number((safeQty * safePrice).toFixed(2)),
            };
          }
        )
      : [];

    let usage: GeneratedQuotePayload["usage"];
    if (user) {
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { freeQuotesUsed: { increment: 1 } },
        select: { plan: true, freeQuotesUsed: true },
      });
      usage = {
        isGuest: false,
        plan: updatedUser.plan === "PRO" ? "PRO" : "FREE",
        used: updatedUser.freeQuotesUsed,
        limit: updatedUser.plan === "PRO" ? null : FREE_QUOTES_LIMIT,
      };
    } else {
      const nextGuestUsed = guestUsed + 1;
      await setGuestQuoteCount(nextGuestUsed);
      usage = {
        isGuest: true,
        plan: "GUEST",
        used: nextGuestUsed,
        limit: GUEST_QUOTES_LIMIT,
      };
    }

    const payload: GeneratedQuotePayload = {
      customerName: String(parsed.customerName ?? "").trim(),
      customerAddress: String(parsed.customerAddress ?? "").trim(),
      customerEmail: String(parsed.customerEmail ?? "").trim(),
      customerPhone: String(parsed.customerPhone ?? "").trim(),
      jobTitle: String(parsed.jobTitle ?? "").trim(),
      scopeSummary: String(parsed.scopeSummary ?? "").trim(),
      lineItems: normalizedLineItems,
      usage,
    };

    return NextResponse.json(payload, {
      headers: { "X-Gemini-Model": modelUsed },
    });
  } catch (error) {
    console.error("POST /api/generate-quote error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to generate quote with AI";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/generate-quote",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
