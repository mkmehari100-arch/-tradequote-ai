import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { discoverUkTradeLeads } from "@/lib/lead-discovery";
import { logSystemEvent } from "@/lib/system-logger";
import {
  formatUkPhoneE164,
  LIVE_APP_URL,
  verifyAutomationAuth,
} from "@/lib/automation-auth";

function buildDefaultPitch(lead: {
  businessName: string;
  contactName: string;
  trade: string;
  area: string;
}): string {
  const greeting = lead.contactName || lead.businessName;
  return `Hi ${greeting}, saw your ${lead.trade.toLowerCase()} work around ${lead.area} — quick one from Manchester. We built a 20-second voice-to-PDF quote app for UK trades with 20% VAT so you stop typing quotes at night.\n\nTry 3 free quotes straight from your phone (no card needed):\n${LIVE_APP_URL}\n\nCheers,\nTradeQuote AI Team`;
}

export async function POST(request: Request) {
  try {
    if (!verifyAutomationAuth(request)) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const limit = Math.max(1, Math.min(15, Number(body.limit ?? 5) || 5));
    const autoDiscoverIfEmpty = Boolean(body.autoDiscoverIfEmpty);

    const existingNewCount = await prisma.growthLead.count({
      where: { status: "NEW" },
    });

    if (existingNewCount < limit && autoDiscoverIfEmpty) {
      const agentConfig = await prisma.agentConfig.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default" },
      });

      const regions = agentConfig.targetRegions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const trades = agentConfig.targetTrades
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
      const region =
        regions.length > 0 ? regions[dayIndex % regions.length] : "Stretford";
      const trade =
        trades.length > 0 ? trades[dayIndex % trades.length] : "Plumber";

      try {
        await discoverUkTradeLeads({
          region,
          trade,
          limit: Math.max(limit - existingNewCount, 5),
        });
      } catch (err) {
        await logSystemEvent({
          severity: "WARN",
          source: "/api/automation/dispatch-batch",
          message: `Auto-discovery before dispatch skipped: ${
            err instanceof Error ? err.message : String(err)
          }`,
        });
      }
    }

    const selectedLeads = await prisma.growthLead.findMany({
      where: { status: "NEW" },
      orderBy: { createdAt: "asc" },
      take: limit,
    });

    const now = new Date();
    if (selectedLeads.length > 0) {
      await prisma.growthLead.updateMany({
        where: { id: { in: selectedLeads.map((l) => l.id) } },
        data: {
          status: "CONTACTED",
          lastContactedAt: now,
        },
      });
    }

    const payloadLeads = selectedLeads.map((l) => ({
      id: l.id,
      businessName: l.businessName,
      contactName: l.contactName,
      trade: l.trade,
      area: l.area,
      phoneE164: formatUkPhoneE164(l.phone),
      email: l.email,
      customPitch: l.customPitch.trim() || buildDefaultPitch(l),
    }));

    await logSystemEvent({
      severity: "INFO",
      source: "/api/automation/dispatch-batch",
      message: `Make.com dispatch-batch returned ${payloadLeads.length} lead(s) (limit=${limit}, autoDiscoverIfEmpty=${autoDiscoverIfEmpty}) and marked them CONTACTED.`,
    });

    return NextResponse.json({
      count: payloadLeads.length,
      leads: payloadLeads,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Dispatch batch failed";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/automation/dispatch-batch",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
