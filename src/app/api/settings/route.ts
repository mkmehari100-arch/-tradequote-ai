import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";

async function getOrCreateSettings(userId: string, userEmail: string) {
  return prisma.businessSettings.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      ...DEFAULT_BUSINESS_SETTINGS,
      email: userEmail || DEFAULT_BUSINESS_SETTINGS.email,
    },
  });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const settings = await getOrCreateSettings(user.id, user.email);
    return NextResponse.json({
      ...settings,
      updatedAt: settings.updatedAt.toISOString(),
    });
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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const body = await request.json();

    const companyName = String(body.companyName ?? "").trim();
    if (!companyName) {
      return NextResponse.json(
        { error: "Company name is required" },
        { status: 400 }
      );
    }

    const logoUrl = String(body.logoUrl ?? "").trim();
    if (logoUrl.length > 350_000) {
      return NextResponse.json(
        { error: "Logo image is too large. Please upload a smaller image." },
        { status: 400 }
      );
    }

    const rawTheme = String(body.pdfTheme ?? "executive");
    const pdfTheme =
      rawTheme === "minimal" || rawTheme === "heritage"
        ? rawTheme
        : "executive";

    const data = {
      companyName,
      logoUrl,
      phone: String(body.phone ?? "").trim(),
      email: String(body.email ?? "").trim(),
      vatRegistered: Boolean(body.vatRegistered),
      vatNumber: String(body.vatNumber ?? "").trim(),
      defaultTerms: String(body.defaultTerms ?? "").trim(),
      pdfTheme,
    };

    const updated = await prisma.businessSettings.upsert({
      where: { userId: user.id },
      update: data,
      create: {
        userId: user.id,
        ...data,
      },
    });

    return NextResponse.json({
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json(
      { error: "Failed to save business settings" },
      { status: 500 }
    );
  }
}
