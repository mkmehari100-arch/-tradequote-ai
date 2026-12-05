import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAutomationAuth } from "@/lib/automation-auth";
import { logSystemEvent } from "@/lib/system-logger";

const DIGEST_RECIPIENT = "crelvantastudio@proton.me";

export async function GET(request: Request) {
  try {
    if (!verifyAutomationAuth(request)) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newSignupsToday,
      paidProUsers,
      leadsContactedToday,
      repliesHandled,
      openSystemErrors,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: since } } }),
      prisma.user.count({ where: { plan: "PRO" } }),
      prisma.growthLead.count({
        where: {
          lastContactedAt: { gte: since },
          status: { in: ["CONTACTED", "REPLIED", "CONVERTED"] },
        },
      }),
      prisma.growthLead.count({
        where: {
          status: "REPLIED",
          updatedAt: { gte: since },
        },
      }),
      prisma.systemLog.count({
        where: { severity: "ERROR", resolved: false },
      }),
    ]);

    const mrrGBP = paidProUsers * 49;
    const ukDate = now.toLocaleDateString("en-GB", {
      timeZone: "Europe/London",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const digestText = [
      `TradeQuote AI — Daily 24h Growth Digest (${ukDate})`,
      `==================================================`,
      `• Total Users:          ${totalUsers}`,
      `• New Signups (24h):    ${newSignupsToday}`,
      `• Paid Trade Pro Users: ${paidProUsers}`,
      `• Monthly MRR (GBP):    £${mrrGBP.toLocaleString("en-GB")}`,
      `• Leads Contacted (24h):${leadsContactedToday}`,
      `• Replies Handled (24h):${repliesHandled}`,
      `• Open System Errors:   ${openSystemErrors}`,
      ``,
      `Command Center: https://tradequote-ai-xi.vercel.app/admin/growth`,
    ].join("\n");

    return NextResponse.json({
      generatedAt: now.toISOString(),
      recipient: DIGEST_RECIPIENT,
      metrics: {
        totalUsers,
        newSignupsToday,
        paidProUsers,
        mrrGBP,
        leadsContactedToday,
        repliesHandled,
        openSystemErrors,
      },
      digestText,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Daily digest failed";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/automation/daily-digest",
      message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
