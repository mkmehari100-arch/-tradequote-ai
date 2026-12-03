import type { BusinessSettingsData, LineItem } from "./types";

export const UK_VAT_RATE = 0.2;

export const DEFAULT_BUSINESS_SETTINGS: Omit<BusinessSettingsData, "id" | "updatedAt"> = {
  companyName: "Oakwood Heating & Plumbing Ltd",
  logoUrl: "",
  phone: "07700 900412",
  email: "quotes@oakwoodheating.co.uk",
  vatRegistered: true,
  vatNumber: "GB 384 9201 44",
  defaultTerms:
    "Quote valid for 30 days from date of issue. 25% deposit required upon acceptance to schedule works and order materials. Remaining balance due within 7 days of completion. All workmanship guaranteed for 12 months. Prices in GBP (£).",
  pdfTheme: "executive",
};

export const SAMPLE_JOB_NOTES = `Boiler swap for Mrs Sarah Jenkins at 42 Maple Close, Bristol BS8 4RT (07712 345678).
Replacing old 18-year-old Ideal boiler in utility room with a new Worcester Bosch Greenstar 4000 30kW Combi.
Need magnetic filter (Adey MagnaClean Pro2), Hive Mini smart stat, chemical system flush, condensate pipe run to internal waste, and Gas Safe commissioning + benchmark cert.
2 days labour for 1 engineer + mate on day 1. Remove and dispose of old boiler.`;

export const SAMPLE_LINE_ITEMS: LineItem[] = [
  {
    id: "sample-1",
    description: "Worcester Bosch Greenstar 4000 30kW Combi Boiler & Flue Kit",
    category: "Materials",
    quantity: 1,
    unit: "unit",
    unitPrice: 1280,
    total: 1280,
  },
  {
    id: "sample-2",
    description: "Adey MagnaClean Pro2 Magnetic Filter & Hive Mini Smart Thermostat",
    category: "Materials",
    quantity: 1,
    unit: "set",
    unitPrice: 245,
    total: 245,
  },
  {
    id: "sample-3",
    description: "Copper pipework, fittings, condensate run & chemical flush inhibitor",
    category: "Materials",
    quantity: 1,
    unit: "lot",
    unitPrice: 165,
    total: 165,
  },
  {
    id: "sample-4",
    description: "Installation labour (Gas Safe registered engineer + mate), commissioning & disposal of old unit",
    category: "Labour",
    quantity: 2,
    unit: "days",
    unitPrice: 420,
    total: 840,
  },
];

export function formatGBP(amount: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatUKDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function calculateQuoteTotals(
  lineItems: LineItem[],
  vatRegistered: boolean
): { subtotal: number; vatAmount: number; total: number } {
  const subtotal = Number(
    lineItems
      .reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0)
      .toFixed(2)
  );
  const vatAmount = vatRegistered ? Number((subtotal * UK_VAT_RATE).toFixed(2)) : 0;
  const total = Number((subtotal + vatAmount).toFixed(2));
  return { subtotal, vatAmount, total };
}
