import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin";
import { discoverUkTradeLeads } from "@/lib/lead-discovery";
import { logSystemEvent } from "@/lib/system-logger";

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const region =
      typeof body.region === "string" && body.region.trim()
        ? body.region.trim()
        : "Stretford";
    const trade =
      typeof body.trade === "string" && body.trade.trim()
        ? body.trade.trim()
        : "Plumber";
    const limit = Number(body.limit ?? 5) || 5;

    const result = await discoverUkTradeLeads({ region, trade, limit });
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Lead discovery failed.";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/admin/discover-leads",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
