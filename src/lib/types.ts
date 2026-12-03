export type QuoteStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED";

export type LineItemCategory = "Labour" | "Materials" | "Callout" | "Other";

export type UserPlan = "FREE" | "PRO";

export type PdfTheme = "executive" | "minimal" | "heritage";

export const PDF_THEMES: Array<{
  id: PdfTheme;
  name: string;
  tagline: string;
  swatches: [string, string, string];
}> = [
  {
    id: "executive",
    name: "Executive Slate & Gold",
    tagline: "Deep charcoal header with champagne-gold accents",
    swatches: ["#0F172A", "#F59E0B", "#F8FAFC"],
  },
  {
    id: "minimal",
    name: "Architectural Minimal White",
    tagline: "Gallery-clean white paper with hairline borders",
    swatches: ["#FFFFFF", "#0F172A", "#E2E8F0"],
  },
  {
    id: "heritage",
    name: "Heritage British Navy",
    tagline: "Classic deep navy with warm brass highlights",
    swatches: ["#0A192F", "#D97706", "#F1F5F9"],
  },
];

export const FREE_QUOTES_LIMIT = 3;
export const GUEST_QUOTES_LIMIT = 2;

export interface UserProfile {
  id: string;
  email: string;
  plan: UserPlan;
  freeQuotesUsed: number;
  stripeCustomerId?: string | null;
  createdAt?: string;
}

export interface LineItem {
  id: string;
  description: string;
  category: LineItemCategory;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface BusinessSettingsData {
  id: string;
  userId?: string;
  companyName: string;
  logoUrl: string;
  phone: string;
  email: string;
  vatRegistered: boolean;
  vatNumber: string;
  defaultTerms: string;
  pdfTheme: PdfTheme;
  updatedAt?: string;
}

export interface QuoteRecord {
  id: string;
  userId?: string;
  quoteNumber: string;
  customerName: string;
  customerAddress: string;
  customerEmail: string;
  customerPhone: string;
  jobTitle: string;
  scopeSummary: string;
  lineItems: LineItem[];
  subtotal: number;
  vatAmount: number;
  total: number;
  status: QuoteStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface GeneratedQuotePayload {
  customerName: string;
  customerAddress: string;
  customerEmail: string;
  customerPhone: string;
  jobTitle: string;
  scopeSummary: string;
  lineItems: LineItem[];
  usage?: {
    isGuest: boolean;
    plan: UserPlan | "GUEST";
    used: number;
    limit: number | null;
  };
}
