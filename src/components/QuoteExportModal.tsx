"use client";

import { useState } from "react";
import {
  X,
  Download,
  MessageSquare,
  Mail,
  Printer,
  Check,
  Loader2,
  Palette,
} from "lucide-react";
import { formatGBP, formatUKDate } from "@/lib/defaults";
import {
  buildMailtoHref,
  buildWhatsAppSummary,
  downloadQuotePdf,
} from "@/lib/quote-export";
import {
  PDF_THEMES,
  type BusinessSettingsData,
  type LineItemCategory,
  type PdfTheme,
  type QuoteRecord,
} from "@/lib/types";

interface QuoteExportModalProps {
  quote: QuoteRecord;
  settings: BusinessSettingsData;
  onClose: () => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

const CATEGORY_BADGE_STYLES: Record<LineItemCategory, string> = {
  Callout: "bg-sky-100 text-sky-800 border-sky-200",
  Labour: "bg-amber-100 text-amber-900 border-amber-200",
  Materials: "bg-slate-100 text-slate-800 border-slate-300",
  Other: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const THEME_PREVIEW_STYLES: Record<
  PdfTheme,
  {
    topBar: string;
    headerBand: string;
    companyName: string;
    metaText: string;
    vatText: string;
    quoteTitle: string;
    refText: string;
    validBadge: string;
    sectionLabel: string;
    tableHead: string;
    totalBox: string;
    totalAmount: string;
  }
> = {
  executive: {
    topBar: "h-2 bg-amber-500",
    headerBand: "bg-[#0F172A] text-white",
    companyName: "text-white",
    metaText: "text-slate-300",
    vatText: "text-slate-400",
    quoteTitle: "text-amber-400",
    refText: "text-white",
    validBadge: "bg-amber-500/20 text-amber-300",
    sectionLabel: "text-amber-700",
    tableHead: "bg-[#0F172A] text-white",
    totalBox: "bg-[#0F172A] text-white",
    totalAmount: "text-amber-400",
  },
  minimal: {
    topBar: "h-1 bg-slate-900",
    headerBand: "bg-white text-slate-900 border-b border-slate-200",
    companyName: "text-slate-950",
    metaText: "text-slate-600",
    vatText: "text-slate-500",
    quoteTitle: "text-slate-900",
    refText: "text-slate-900",
    validBadge: "bg-slate-100 text-slate-700 border border-slate-200",
    sectionLabel: "text-slate-500",
    tableHead: "bg-slate-100 text-slate-900 border-b border-slate-200",
    totalBox: "bg-slate-100 text-slate-950 border border-slate-900",
    totalAmount: "text-slate-950",
  },
  heritage: {
    topBar: "h-2 bg-amber-600",
    headerBand: "bg-[#0A192F] text-white",
    companyName: "text-white",
    metaText: "text-slate-300",
    vatText: "text-slate-400",
    quoteTitle: "text-amber-400",
    refText: "text-white",
    validBadge: "bg-amber-600/25 text-amber-200",
    sectionLabel: "text-[#0A192F]",
    tableHead: "bg-[#0A192F] text-white",
    totalBox: "bg-[#0A192F] text-white",
    totalAmount: "text-amber-400",
  },
};

export function QuoteExportModal({
  quote,
  settings,
  onClose,
  onNotify,
}: QuoteExportModalProps) {
  const [selectedTheme, setSelectedTheme] = useState<PdfTheme>(
    settings.pdfTheme || "executive"
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const themeStyle =
    THEME_PREVIEW_STYLES[selectedTheme] || THEME_PREVIEW_STYLES.executive;

  const handleDownloadPdf = async () => {
    setIsDownloading(true);
    try {
      await downloadQuotePdf(quote, settings, selectedTheme);
      onNotify(`Downloaded A4 PDF for ${quote.quoteNumber}`, "success");
    } catch (error) {
      console.error("PDF generation failed:", error);
      onNotify("Could not generate PDF. Try Print -> Save as PDF.", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const message = buildWhatsAppSummary(quote, settings);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedWhatsApp(true);
      onNotify("Copied! Ready to paste into WhatsApp.", "success");
      window.setTimeout(() => setCopiedWhatsApp(false), 2500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = message;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedWhatsApp(true);
      onNotify("Copied! Ready to paste into WhatsApp.", "success");
      window.setTimeout(() => setCopiedWhatsApp(false), 2500);
    }
  };

  const mailtoHref = buildMailtoHref(quote, settings);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview and export quote ${quote.quoteNumber}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#06090F]/92 backdrop-blur-md print:static print:bg-white"
    >
      {/* Top Action Bar */}
      <div className="no-print border-b border-white/[0.08] bg-[#06090F]/95 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold text-amber-400">
                  {quote.quoteNumber}
                </p>
                <h2 className="text-sm font-bold text-white sm:text-base">
                  Preview &amp; Export A4 Quote
                </h2>
              </div>
              <button
                type="button"
                id="btn-close-export-modal-mobile"
                onClick={onClose}
                aria-label="Close preview"
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-2 text-slate-400 hover:text-white sm:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="btn-download-pdf"
                disabled={isDownloading}
                onClick={handleDownloadPdf}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60 sm:flex-initial sm:text-sm"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Download PDF
              </button>

              <button
                type="button"
                id="btn-copy-whatsapp"
                onClick={handleCopyWhatsApp}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 sm:flex-initial sm:text-sm"
              >
                {copiedWhatsApp ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <MessageSquare className="h-4 w-4" />
                    Copy WhatsApp Summary
                  </>
                )}
              </button>

              <a
                id="btn-send-email"
                href={mailtoHref}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-white/[0.09] sm:flex-initial sm:text-sm"
              >
                <Mail className="h-4 w-4 text-amber-400" />
                Send via Email
              </a>

              <button
                type="button"
                id="btn-print-quote"
                onClick={() => window.print()}
                title="Print or Save as PDF"
                className="hidden items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08] hover:text-white md:inline-flex"
              >
                <Printer className="h-4 w-4" />
                Print
              </button>

              <button
                type="button"
                id="btn-close-export-modal"
                onClick={onClose}
                aria-label="Close preview"
                className="hidden rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5 text-slate-400 transition hover:bg-white/[0.09] hover:text-white sm:inline-flex"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Designer PDF Theme Switcher */}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Palette className="h-3.5 w-3.5 text-amber-400" />
              PDF Theme:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PDF_THEMES.map((theme) => {
                const active = selectedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    id={`btn-modal-theme-${theme.id}`}
                    onClick={() => setSelectedTheme(theme.id)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                        : "border-white/[0.08] bg-white/[0.03] text-slate-400 hover:border-white/[0.16] hover:text-slate-200"
                    }`}
                  >
                    <span className="flex items-center gap-0.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/20"
                        style={{ backgroundColor: theme.swatches[0] }}
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/20"
                        style={{ backgroundColor: theme.swatches[1] }}
                      />
                    </span>
                    {theme.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable A4 Paper Preview Area */}
      <div className="flex-1 overflow-y-auto px-3 py-6 sm:px-6 print:overflow-visible print:p-0">
        <div
          id="a4-quote-document"
          className="print-sheet mx-auto w-full max-w-[210mm] overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl shadow-black/60 transition-all print:max-w-none print:rounded-none print:shadow-none"
        >
          {/* Top Accent Bar */}
          <div className={`w-full ${themeStyle.topBar}`} />

          {/* Header Band */}
          <div className={`px-6 py-6 sm:px-9 ${themeStyle.headerBand}`}>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                {settings.logoUrl && (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1.5 border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.logoUrl}
                      alt={`${settings.companyName} logo`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <div>
                  <h3
                    className={`text-xl font-extrabold tracking-tight ${themeStyle.companyName}`}
                  >
                    {settings.companyName}
                  </h3>
                  <div
                    className={`mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs ${themeStyle.metaText}`}
                  >
                    {settings.phone && <span>Tel: {settings.phone}</span>}
                    {settings.email && <span>{settings.email}</span>}
                  </div>
                  <p className={`mt-1 font-mono text-[11px] ${themeStyle.vatText}`}>
                    {settings.vatRegistered && settings.vatNumber
                      ? `VAT Registration No: ${settings.vatNumber}`
                      : "Non-VAT Registered Business"}
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <p
                  className={`text-2xl font-black tracking-wider ${themeStyle.quoteTitle}`}
                >
                  QUOTATION
                </p>
                <p
                  className={`mt-1 font-mono text-sm font-bold ${themeStyle.refText}`}
                >
                  Ref: {quote.quoteNumber}
                </p>
                <p className={`mt-0.5 text-xs ${themeStyle.metaText}`}>
                  Issued: {formatUKDate(quote.createdAt)}
                </p>
                <span
                  className={`mt-2 inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${themeStyle.validBadge}`}
                >
                  Valid for 30 Days
                </span>
              </div>
            </div>
          </div>

          {/* Document Body */}
          <div className="space-y-6 px-6 py-7 sm:px-9">
            {/* Customer Block */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Prepared For
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {quote.customerName || "Valued Customer"}
              </p>
              {quote.customerAddress && (
                <p className="mt-0.5 text-sm text-slate-700">
                  {quote.customerAddress}
                </p>
              )}
              {(quote.customerPhone || quote.customerEmail) && (
                <p className="mt-1 text-xs text-slate-600">
                  {[quote.customerPhone, quote.customerEmail]
                    .filter(Boolean)
                    .join("  •  ")}
                </p>
              )}
            </div>

            {/* Job Title & Scope of Work */}
            <div>
              <p
                className={`text-[11px] font-bold uppercase tracking-wider ${themeStyle.sectionLabel}`}
              >
                Job Title &amp; Scope of Work
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-slate-900">
                {quote.jobTitle || "Trade Quotation"}
              </h4>
              {quote.scopeSummary && (
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {quote.scopeSummary}
                </p>
              )}
            </div>

            {/* Itemised Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead
                  className={`text-xs uppercase tracking-wider ${themeStyle.tableHead}`}
                >
                  <tr>
                    <th className="px-3.5 py-3 font-semibold">Category</th>
                    <th className="px-3.5 py-3 font-semibold">Description</th>
                    <th className="px-3.5 py-3 text-right font-semibold">Qty</th>
                    <th className="px-3.5 py-3 text-right font-semibold">
                      Unit Price
                    </th>
                    <th className="px-3.5 py-3 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {quote.lineItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3.5 py-6 text-center text-sm text-slate-500"
                      >
                        No line items added yet.
                      </td>
                    </tr>
                  ) : (
                    quote.lineItems.map((item, idx) => (
                      <tr
                        key={item.id}
                        className={idx % 2 === 1 ? "bg-slate-50/80" : "bg-white"}
                      >
                        <td className="px-3.5 py-3 align-top">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold ${
                              CATEGORY_BADGE_STYLES[item.category] ||
                              CATEGORY_BADGE_STYLES.Other
                            }`}
                          >
                            {item.category}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 align-top text-slate-800">
                          {item.description}
                        </td>
                        <td className="px-3.5 py-3 text-right align-top font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-3.5 py-3 text-right align-top font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatGBP(item.unitPrice)}
                        </td>
                        <td className="px-3.5 py-3 text-right align-top font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatGBP(item.total)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="flex justify-end">
              <div className="w-full max-w-xs space-y-2 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal (Net)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatGBP(quote.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>
                    {settings.vatRegistered
                      ? "UK VAT (20%)"
                      : "VAT (Not Registered)"}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatGBP(quote.vatAmount)}
                  </span>
                </div>
                <div
                  className={`flex items-center justify-between rounded-lg px-4 py-3 text-base font-extrabold ${themeStyle.totalBox}`}
                >
                  <span>GRAND TOTAL</span>
                  <span
                    className={`font-mono text-lg tabular-nums ${themeStyle.totalAmount}`}
                  >
                    {formatGBP(quote.total)}
                  </span>
                </div>
              </div>
            </div>

            {/* Default Payment Terms Footer */}
            {settings.defaultTerms && (
              <div className="border-t border-slate-200 pt-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Terms &amp; Conditions
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {settings.defaultTerms}
                </p>
              </div>
            )}

            {/* Document Footer */}
            <div className="border-t border-slate-100 pt-3 text-center text-[11px] text-slate-400">
              Generated with TradeQuote AI • {settings.companyName} •{" "}
              {quote.quoteNumber}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
