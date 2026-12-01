export type QuoteStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED";

export type LineItemCategory = "Labour" | "Materials" | "Callout" | "Other";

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
  id: number;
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
}
