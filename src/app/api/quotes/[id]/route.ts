import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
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

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { id } = await context.params;
    const quote = await prisma.quote.findFirst({
      where: { id, userId: user.id },
    });

    if (!quote) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...quote,
      lineItems: parseLineItems(quote.lineItems),
      createdAt: quote.createdAt.toISOString(),
      updatedAt: quote.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("GET /api/quotes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch quote" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.quote.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (
      typeof body.status === "string" &&
      VALID_STATUSES.includes(body.status as QuoteStatus)
    ) {
      updateData.status = body.status;
    }
    if (typeof body.customerName === "string")
      updateData.customerName = body.customerName.trim();
    if (typeof body.customerAddress === "string")
      updateData.customerAddress = body.customerAddress.trim();
    if (typeof body.customerEmail === "string")
      updateData.customerEmail = body.customerEmail.trim();
    if (typeof body.customerPhone === "string")
      updateData.customerPhone = body.customerPhone.trim();
    if (typeof body.jobTitle === "string")
      updateData.jobTitle = body.jobTitle.trim();
    if (typeof body.scopeSummary === "string")
      updateData.scopeSummary = body.scopeSummary.trim();

    if (Array.isArray(body.lineItems)) {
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

      const normalized: LineItem[] = body.lineItems.map(
        (item: Partial<LineItem>, index: number) => {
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
        }
      );

      const settings = await prisma.businessSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          ...DEFAULT_BUSINESS_SETTINGS,
          email: user.email,
        },
      });

      const applyVat =
        typeof body.vatRegistered === "boolean"
          ? body.vatRegistered
          : settings.vatRegistered;

      const { subtotal, vatAmount, total } = calculateQuoteTotals(
        normalized,
        applyVat
      );
      updateData.lineItems = JSON.stringify(normalized);
      updateData.subtotal = subtotal;
      updateData.vatAmount = vatAmount;
      updateData.total = total;
    }

    const updated = await prisma.quote.update({
      where: { id: existing.id },
      data: updateData,
    });

    return NextResponse.json({
      ...updated,
      lineItems: parseLineItems(updated.lineItems),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/quotes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update quote" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.quote.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }

    await prisma.quote.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/quotes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete quote" },
      { status: 500 }
    );
  }
}
