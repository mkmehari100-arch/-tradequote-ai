import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { runGrowthAgent } from "@/lib/growth-agent";
import { GrowthCommandCenter } from "@/components/GrowthCommandCenter";

async function GrowthAdminLoader() {
  await connection();

  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth?mode=login");
  }

  if (!isAdminEmail(user.email)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06090F] px-4 text-slate-100">
        <div className="glass-panel-elevated max-w-md rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-extrabold text-white">
            Founder Access Only
          </h1>
          <p className="text-sm text-slate-400">
            Signed in as <span className="font-mono text-slate-200">{user.email}</span>.
            The TradeQuote Growth Agent dashboard is restricted to the configured
            admin account.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center justify-center rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
          >
            Back to Workspace
          </Link>
        </div>
      </div>
    );
  }

  // Immediate Start on First Boot: auto-trigger Growth Agent when campaigns table is empty
  const existingCampaigns = await prisma.marketingCampaign.count();
  if (existingCampaigns === 0) {
    await runGrowthAgent("FIRST_BOOT");
  }

  const [
    totalUsers,
    proUsers,
    totalQuotes,
    lifecycleUsers,
    leads,
    campaigns,
    logs,
    lastHeartbeat,
    agentConfig,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { plan: "PRO" } }),
    prisma.quote.count(),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        email: true,
        plan: true,
        freeQuotesUsed: true,
        lifecycleStage: true,
        lastLifecycleEmailAt: true,
        createdAt: true,
      },
    }),
    prisma.growthLead.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.marketingCampaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.systemLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.systemLog.findFirst({
      where: { source: "growth-agent/heartbeat" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.agentConfig.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    }),
  ]);

  const unresolvedErrors = logs.filter(
    (l) => l.severity === "ERROR" && !l.resolved
  ).length;

  return (
    <GrowthCommandCenter
      adminEmail={user.email}
      initialAgentConfig={{
        id: agentConfig.id,
        autoDiscoverEnabled: agentConfig.autoDiscoverEnabled,
        dailyLeadTarget: agentConfig.dailyLeadTarget,
        preferredSendHourUk: agentConfig.preferredSendHourUk,
        targetRegions: agentConfig.targetRegions,
        targetTrades: agentConfig.targetTrades,
        lastDiscoveryRunAt: agentConfig.lastDiscoveryRunAt
          ? agentConfig.lastDiscoveryRunAt.toISOString()
          : null,
      }}
      metrics={{
        totalUsers,
        proUsers,
        mrrGBP: proUsers * 49,
        totalQuotes,
        activeLeads: leads.length,
        unresolvedErrors,
        lastAgentRun: lastHeartbeat ? lastHeartbeat.createdAt.toISOString() : null,
      }}
      lifecycleUsers={lifecycleUsers.map((u) => ({
        ...u,
        lastLifecycleEmailAt: u.lastLifecycleEmailAt
          ? u.lastLifecycleEmailAt.toISOString()
          : null,
        createdAt: u.createdAt.toISOString(),
      }))}
      initialLeads={leads.map((l) => ({
        ...l,
        sourceUrl: l.sourceUrl ?? null,
        lastContactedAt: l.lastContactedAt
          ? l.lastContactedAt.toISOString()
          : null,
        createdAt: l.createdAt.toISOString(),
      }))}
      initialCampaigns={campaigns.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      }))}
      initialLogs={logs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      }))}
    />
  );
}

export default function AdminGrowthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#06090F] text-sm text-slate-400">
          Bootstrapping TradeQuote Growth Agent…
        </div>
      }
    >
      <GrowthAdminLoader />
    </Suspense>
  );
}
