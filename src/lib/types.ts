export type QuoteStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED";

export type LineItemCategory = "Labour" | "Materials" | "Callout" | "Other";

export type UserPlan = "FREE" | "PRO";

export const FREE_QUOTES_LIMIT = 3;
export const GUEST_QUOTES_LIMIT = 2;

export interface UserProfile {
  id: string;
  email: string;
  plan: UserPlan;
  freeQuotesUsed: number;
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
