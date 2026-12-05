import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getGuestQuoteCount } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import { TradeQuoteApp } from "@/components/TradeQuoteApp";
import type {
  BusinessSettingsData,
  LineItem,
  QuoteRecord,
  QuoteStatus,
} from "@/lib/types";

function safeParseLineItems(raw: string): LineItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function WorkspaceLoader() {
  await connection();

  const user = await getCurrentUser();

  if (!user) {
    const guestUses = await getGuestQuoteCount();
    const demoSettings: BusinessSettingsData = {
      id: "demo-settings",
      ...DEFAULT_BUSINESS_SETTINGS,
    };

    return (
      <TradeQuoteApp
        initialUser={null}
        initialGuestUses={guestUses}
        initialSettings={demoSettings}
        initialQuotes={[]}
      />
    );
  }

  const [settingsRow, quoteRows] = await Promise.all([
    prisma.businessSettings.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        ...DEFAULT_BUSINESS_SETTINGS,
        email: user.email,
      },
    }),
    prisma.quote.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const rawTheme = settingsRow.pdfTheme;
  const pdfTheme =
    rawTheme === "minimal" || rawTheme === "heritage" ? rawTheme : "executive";

  const initialSettings: BusinessSettingsData = {
    id: settingsRow.id,
    userId: settingsRow.userId,
    companyName: settingsRow.companyName,
    logoUrl: settingsRow.logoUrl,
    phone: settingsRow.phone,
    email: settingsRow.email,
    vatRegistered: settingsRow.vatRegistered,
    vatNumber: settingsRow.vatNumber,
    defaultTerms: settingsRow.defaultTerms,
    pdfTheme,
    updatedAt: settingsRow.updatedAt.toISOString(),
  };

  const initialQuotes: QuoteRecord[] = quoteRows.map((q) => ({
    id: q.id,
    userId: q.userId,
    quoteNumber: q.quoteNumber,
    customerName: q.customerName,
    customerAddress: q.customerAddress,
    customerEmail: q.customerEmail,
    customerPhone: q.customerPhone,
    jobTitle: q.jobTitle,
    scopeSummary: q.scopeSummary,
    lineItems: safeParseLineItems(q.lineItems),
    subtotal: q.subtotal,
    vatAmount: q.vatAmount,
    total: q.total,
    status: q.status as QuoteStatus,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
  }));

  return (
    <TradeQuoteApp
      initialUser={user}
      isAdmin={isAdminEmail(user.email)}
      initialGuestUses={0}
      initialSettings={initialSettings}
      initialQuotes={initialQuotes}
    />
  );
}

export default function AppWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0b1120] text-sm text-slate-400">
          Loading TradeQuote AI Workspace…
        </div>
      }
    >
      <WorkspaceLoader />
    </Suspense>
  );
}
