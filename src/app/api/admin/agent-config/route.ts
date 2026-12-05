import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";

function serializeConfig(config: {
  id: string;
  autoDiscoverEnabled: boolean;
  dailyLeadTarget: number;
  preferredSendHourUk: number;
  targetRegions: string;
  targetTrades: string;
  lastDiscoveryRunAt: Date | null;
  updatedAt: Date;
}) {
  return {
    ...config,
    lastDiscoveryRunAt: config.lastDiscoveryRunAt
      ? config.lastDiscoveryRunAt.toISOString()
      : null,
    updatedAt: config.updatedAt.toISOString(),
  };
}

export async function GET() {
  const admin = await requireAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const config = await prisma.agentConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  return NextResponse.json(serializeConfig(config));
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const dailyLeadTarget = Math.max(
      1,
      Math.min(50, Number(body.dailyLeadTarget ?? 10) || 10)
    );
    const preferredSendHourUk = Math.max(
      6,
      Math.min(20, Number(body.preferredSendHourUk ?? 8) || 8)
    );

    const data = {
      autoDiscoverEnabled: Boolean(body.autoDiscoverEnabled),
      dailyLeadTarget,
      preferredSendHourUk,
      targetRegions:
        String(body.targetRegions ?? "").trim() ||
        "Stretford, Sale, Altrincham, Chorlton, Didsbury, Salford, Stockport",
      targetTrades:
        String(body.targetTrades ?? "").trim() ||
        "Plumber, Electrician, Gas Engineer, Roofer, Builder",
    };

    const updated = await prisma.agentConfig.upsert({
      where: { id: "default" },
      update: data,
      create: {
        id: "default",
        ...data,
      },
    });

    return NextResponse.json(serializeConfig(updated));
  } catch (error) {
    console.error("PATCH /api/admin/agent-config error:", error);
    return NextResponse.json(
      { error: "Failed to save agent schedule configuration." },
      { status: 500 }
    );
  }
}
