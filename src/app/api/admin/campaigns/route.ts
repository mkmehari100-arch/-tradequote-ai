import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";
import { generateCampaignBatch } from "@/lib/growth-agent";

export async function GET() {
  const admin = await requireAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const campaigns = await prisma.marketingCampaign.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(
    campaigns.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))
  );
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const focus =
      typeof body.focus === "string" && body.focus.trim()
        ? body.focus.trim()
        : undefined;

    const created = await generateCampaignBatch(focus);
    return NextResponse.json(
      created.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/campaigns error:", error);
    return NextResponse.json(
      { error: "Failed to generate campaigns." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const admin = await requireAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Campaign id required" }, { status: 400 });
  }

  await prisma.marketingCampaign.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
