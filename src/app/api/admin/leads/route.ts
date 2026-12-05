import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";
import { generateLeadPitch } from "@/lib/growth-agent";

export async function GET() {
  const admin = await requireAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const leads = await prisma.growthLead.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(
    leads.map((l) => ({
      ...l,
      lastContactedAt: l.lastContactedAt ? l.lastContactedAt.toISOString() : null,
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
    }))
  );
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();

    // Bulk CSV import mode: { leads: [...] }
    if (Array.isArray(body.leads)) {
      const validLeads = body.leads
        .map((row: Record<string, unknown>) => ({
          businessName: String(row.businessName ?? "").trim(),
          contactName: String(row.contactName ?? "").trim(),
          trade: String(row.trade ?? "Plumber").trim() || "Plumber",
          area: String(row.area ?? "Manchester").trim() || "Manchester",
          phone: String(row.phone ?? "").trim(),
          email: String(row.email ?? "").trim(),
        }))
        .filter((r: { businessName: string }) => r.businessName.length > 0)
        .slice(0, 100);

      if (validLeads.length === 0) {
        return NextResponse.json(
          { error: "No valid leads found in CSV." },
          { status: 400 }
        );
      }

      const created = await Promise.all(
        validLeads.map((lead: {
          businessName: string;
          contactName: string;
          trade: string;
          area: string;
          phone: string;
          email: string;
        }) =>
          prisma.growthLead.create({
            data: {
              ...lead,
              status: "NEW",
              customPitch: "",
            },
          })
        )
      );

      return NextResponse.json(
        {
          imported: created.length,
          leads: created.map((l) => ({
            ...l,
            lastContactedAt: null,
            createdAt: l.createdAt.toISOString(),
            updatedAt: l.updatedAt.toISOString(),
          })),
        },
        { status: 201 }
      );
    }

    // Single lead creation
    const businessName = String(body.businessName ?? "").trim();
    const trade = String(body.trade ?? "").trim();
    if (!businessName || !trade) {
      return NextResponse.json(
        { error: "Business name and trade are required." },
        { status: 400 }
      );
    }

    const contactName = String(body.contactName ?? "").trim();
    const area = String(body.area ?? "Manchester").trim() || "Manchester";
    const phone = String(body.phone ?? "").trim();
    const email = String(body.email ?? "").trim();

    let customPitch = String(body.customPitch ?? "").trim();
    if (!customPitch && body.autoPitch !== false) {
      customPitch = await generateLeadPitch({
        businessName,
        contactName,
        trade,
        area,
      });
    }

    const created = await prisma.growthLead.create({
      data: {
        businessName,
        contactName,
        trade,
        area,
        phone,
        email,
        status: "NEW",
        customPitch,
      },
    });

    return NextResponse.json(
      {
        ...created,
        lastContactedAt: null,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/leads error:", error);
    return NextResponse.json(
      { error: "Failed to save lead." },
      { status: 500 }
    );
  }
}
