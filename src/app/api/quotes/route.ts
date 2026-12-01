import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateQuoteTotals, DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import type { LineItem, QuoteStatus } from "@/lib/types";

const VALID_STATUSES: QuoteStatus[] = ["DRAFT", "SENT", "ACCEPTED", "DECLINED"];

function parseLineItems(raw: string): LineItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializeQuote(quote: {
  id: string;
  quoteNumber: string;
  customerName: string;
  customerAddress: string;
  customerEmail: string;
  customerPhone: string;
  jobTitle: string;
  scopeSummary: string;
  lineItems: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...quote,
    lineItems: parseLineItems(quote.lineItems),
    createdAt: quote.createdAt.toISOString(),
    updatedAt: quote.updatedAt.toISOString(),
  };
}

async function generateNextQuoteNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `QS-${year}-`;
  const latest = await prisma.quote.findFirst({
    where: { quoteNumber: { startsWith: prefix } },
    orderBy: { quoteNumber: "desc" },
    select: { quoteNumber: true },
  });

  let nextSeq = 1;
  if (latest?.quoteNumber) {
    const suffix = latest.quoteNumber.slice(prefix.length);
    const parsed = parseInt(suffix, 10);
    if (!Number.isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const q = searchParams.get("q")?.trim();

    const where: Record<string, unknown> = {};
    if (statusParam && VALID_STATUSES.includes(statusParam as QuoteStatus)) {
      where.status = statusParam;
    }
    if (q) {
      where.OR = [
        { quoteNumber: { contains: q } },
        { customerName: { contains: q } },
        { jobTitle: { contains: q } },
      ];
    }

    const quotes = await prisma.quote.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(quotes.map(serializeQuote));
  } catch (error) {
    console.error("GET /api/quotes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch quotes" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const customerName = String(body.customerName ?? "").trim();
    const jobTitle = String(body.jobTitle ?? "").trim();

    if (!customerName || !jobTitle) {
      return NextResponse.json(
        { error: "Customer name and job title are required" },
        { status: 400 }
      );
    }

    const normalizeCategory = (cat?: string): LineItem["category"] => {
      switch ((cat || "").toLowerCase()) {
        case "labour":
          return "Labour";
        case "materials":
          return "Materials";
        case "callout":
          return "Callout";
        default:
          return "Other";
      }
    };

    const rawItems: LineItem[] = Array.isArray(body.lineItems)
      ? body.lineItems.map((item: Partial<LineItem>, index: number) => {
          const quantity = Number(item.quantity ?? 1);
          const unitPrice = Number(item.unitPrice ?? 0);
          return {
            id: String(item.id || `item-${Date.now()}-${index}`),
            description: String(item.description ?? "").trim(),
            category: normalizeCategory(item.category),
            quantity: Number.isFinite(quantity) && quantity >= 0 ? quantity : 1,
            unit: String(item.unit ?? "unit").trim() || "unit",
            unitPrice: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
            total: Number((quantity * unitPrice).toFixed(2)),
          };
        })
      : [];

    const settings = await prisma.businessSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1, ...DEFAULT_BUSINESS_SETTINGS },
    });

    const applyVat =
      typeof body.vatRegistered === "boolean"
        ? body.vatRegistered
        : settings.vatRegistered;

    const { subtotal, vatAmount, total } = calculateQuoteTotals(rawItems, applyVat);
    const quoteNumber = await generateNextQuoteNumber();
    const status: QuoteStatus = VALID_STATUSES.includes(body.status)
      ? body.status
      : "DRAFT";

    const created = await prisma.quote.create({
      data: {
        quoteNumber,
        customerName,
        customerAddress: String(body.customerAddress ?? "").trim(),
        customerEmail: String(body.customerEmail ?? "").trim(),
        customerPhone: String(body.customerPhone ?? "").trim(),
        jobTitle,
        scopeSummary: String(body.scopeSummary ?? "").trim(),
        lineItems: JSON.stringify(rawItems),
        subtotal,
        vatAmount,
        total,
        status,
      },
    });

    return NextResponse.json(serializeQuote(created), { status: 201 });
  } catch (error) {
    console.error("POST /api/quotes error:", error);
    return NextResponse.json(
      { error: "Failed to create quote" },
      { status: 500 }
    );
  }
}
