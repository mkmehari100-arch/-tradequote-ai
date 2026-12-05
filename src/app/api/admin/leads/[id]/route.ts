import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";
import { generateLeadPitch } from "@/lib/growth-agent";

const VALID_LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "REPLIED",
  "TRIALING",
  "PAID",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await prisma.growthLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (
      typeof body.status === "string" &&
      VALID_LEAD_STATUSES.includes(body.status)
    ) {
      data.status = body.status;
      if (body.status === "CONTACTED") {
        data.lastContactedAt = new Date();
      }
    }

    if (typeof body.customPitch === "string") {
      data.customPitch = body.customPitch.trim();
    }

    if (body.regeneratePitch === true) {
      data.customPitch = await generateLeadPitch({
        businessName: existing.businessName,
        contactName: existing.contactName,
        trade: existing.trade,
        area: existing.area,
      });
    }

    const updated = await prisma.growthLead.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      ...updated,
      lastContactedAt: updated.lastContactedAt
        ? updated.lastContactedAt.toISOString()
        : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/admin/leads/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  await prisma.growthLead.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
