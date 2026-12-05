import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/admin";
import { runGrowthAgent } from "@/lib/growth-agent";
import { logSystemEvent } from "@/lib/system-logger";

async function authorizeCronOrAdmin(request: Request): Promise<string | null> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") || "";

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return "VERCEL_CRON";
  }

  const admin = await requireAdminUser();
  if (admin) {
    return `ADMIN (${admin.email})`;
  }

  return null;
}

export async function GET(request: Request) {
  try {
    const triggerSource = await authorizeCronOrAdmin(request);
    if (!triggerSource) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const summary = await runGrowthAgent(triggerSource);
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Growth agent run failed";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/cron/growth-agent",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
