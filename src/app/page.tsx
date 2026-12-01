import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/defaults";
import { QuoteSnapApp } from "@/components/QuoteSnapApp";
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

async function QuoteSnapLoader() {
  await connection();

  const [settingsRow, quoteRows] = await Promise.all([
    prisma.businessSettings.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        ...DEFAULT_BUSINESS_SETTINGS,
      },
    }),
    prisma.quote.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const initialSettings: BusinessSettingsData = {
    id: settingsRow.id,
    companyName: settingsRow.companyName,
    logoUrl: settingsRow.logoUrl,
    phone: settingsRow.phone,
    email: settingsRow.email,
    vatRegistered: settingsRow.vatRegistered,
    vatNumber: settingsRow.vatNumber,
    defaultTerms: settingsRow.defaultTerms,
    updatedAt: settingsRow.updatedAt.toISOString(),
  };

  const initialQuotes: QuoteRecord[] = quoteRows.map((q) => ({
    id: q.id,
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
    <QuoteSnapApp
      initialSettings={initialSettings}
      initialQuotes={initialQuotes}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0b1120] text-sm text-slate-400">
          Loading QuoteSnap AI…
        </div>
      }
    >
      <QuoteSnapLoader />
    </Suspense>
  );
}
