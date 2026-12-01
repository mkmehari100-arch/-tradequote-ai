import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";

async function getOrCreateSettings() {
  return prisma.businessSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      ...DEFAULT_BUSINESS_SETTINGS,
    },
  });
}

export async function GET() {
  try {
    const settings = await getOrCreateSettings();
    return NextResponse.json(settings);
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "Failed to load business settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    const companyName = String(body.companyName ?? "").trim();
    if (!companyName) {
      return NextResponse.json(
        { error: "Company name is required" },
        { status: 400 }
      );
    }

    const data = {
      companyName,
      logoUrl: String(body.logoUrl ?? "").trim(),
      phone: String(body.phone ?? "").trim(),
      email: String(body.email ?? "").trim(),
      vatRegistered: Boolean(body.vatRegistered),
      vatNumber: String(body.vatNumber ?? "").trim(),
      defaultTerms: String(body.defaultTerms ?? "").trim(),
    };

    const updated = await prisma.businessSettings.upsert({
      where: { id: 1 },
      update: data,
      create: {
        id: 1,
        ...data,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json(
      { error: "Failed to save business settings" },
      { status: 500 }
    );
  }
}
