"use client";

import { useMemo, useState } from "react";
import {
  Search,
  ChevronDown,
  ChevronUp,
  Trash2,
  MapPin,
  Phone,
  Mail,
  FileText,
  FileOutput,
  Plus,
} from "lucide-react";
import { formatGBP, formatUKDate } from "@/lib/defaults";
import type { QuoteRecord, QuoteStatus } from "@/lib/types";

interface SavedQuotesViewProps {
  quotes: QuoteRecord[];
  onStatusChange: (id: string, status: QuoteStatus) => Promise<void>;
  onDeleteQuote: (id: string) => Promise<void>;
  onPreviewQuote: (quote: QuoteRecord) => void;
  onNewQuoteClick: () => void;
}

const STATUS_STYLES: Record<QuoteStatus, string> = {
  DRAFT: "bg-slate-800 text-slate-200 border-slate-700",
  SENT: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  ACCEPTED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  DECLINED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

const FILTER_OPTIONS: Array<{ label: string; value: QuoteStatus | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Draft", value: "DRAFT" },
  { label: "Sent", value: "SENT" },
  { label: "Accepted", value: "ACCEPTED" },
  { label: "Declined", value: "DECLINED" },
];

export function SavedQuotesView({
  quotes,
  onStatusChange,
  onDeleteQuote,
  onPreviewQuote,
  onNewQuoteClick,
}: SavedQuotesViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | "ALL">("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredQuotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return quotes.filter((q) => {
      if (statusFilter !== "ALL" && q.status !== statusFilter) return false;
      if (!query) return true;
      return (
        q.quoteNumber.toLowerCase().includes(query) ||
        q.customerName.toLowerCase().includes(query) ||
        q.jobTitle.toLowerCase().includes(query) ||
        q.customerAddress.toLowerCase().includes(query)
      );
    });
  }, [quotes, search, statusFilter]);

  const metrics = useMemo(() => {
    const totalValue = quotes.reduce((sum, q) => sum + q.total, 0);
    const acceptedValue = quotes
      .filter((q) => q.status === "ACCEPTED")
      .reduce((sum, q) => sum + q.total, 0);
    return {
      count: quotes.length,
      totalValue,
      acceptedValue,
    };
  }, [quotes]);

  const handleStatusUpdate = async (id: string, nextStatus: QuoteStatus) => {
    setBusyId(id);
    try {
      await onStatusChange(id, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteQuote(id);
      if (expandedId === id) setExpandedId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Saved Quotes
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track drafts, sent estimates, and won jobs stored locally in SQLite.
          </p>
        </div>
        <button
          type="button"
          id="btn-saved-new-quote"
          onClick={onNewQuoteClick}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          New Quote
        </button>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Quotes
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
            {metrics.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Pipeline
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums sm:text-xl">
            {formatGBP(metrics.totalValue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Won
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums sm:text-xl">
            {formatGBP(metrics.acceptedValue)}
          </p>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            id="input-search-quotes"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer, job title, or quote #..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                statusFilter === opt.value
                  ? "bg-amber-500 text-slate-950"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quotes List */}
      {filteredQuotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-200">
            {quotes.length === 0 ? "No quotes saved yet" : "No matching quotes"}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {quotes.length === 0
              ? "Create your first trade quote or load the UK sample job to see it here."
              : "Try clearing your search term or switching status filters."}
          </p>
          {quotes.length === 0 && (
            <button
              type="button"
              onClick={onNewQuoteClick}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              Create First Quote
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuotes.map((quote) => {
            const isExpanded = expandedId === quote.id;
            const isBusy = busyId === quote.id;
            return (
              <article
                key={quote.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/90 transition hover:border-slate-700"
              >
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-amber-400">
                          {quote.quoteNumber}
                        </span>
                        <span className="text-xs text-slate-500">•</span>
                        <span className="text-xs text-slate-400">
                          {formatUKDate(quote.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-white">
                        {quote.jobTitle}
                      </h3>
                      <p className="mt-0.5 text-sm text-slate-300">
                        {quote.customerName}
                        {quote.customerAddress ? (
                          <span className="text-slate-500">
                            {" "}
                            — {quote.customerAddress}
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <span className="font-mono text-lg font-bold text-white tabular-nums">
                        {formatGBP(quote.total)}
                      </span>
                      <select
                        aria-label={`Status for ${quote.quoteNumber}`}
                        disabled={isBusy}
                        value={quote.status}
                        onChange={(e) =>
                          handleStatusUpdate(quote.id, e.target.value as QuoteStatus)
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide focus:outline-none ${
                          STATUS_STYLES[quote.status] || STATUS_STYLES.DRAFT
                        }`}
                      >
                        <option value="DRAFT" className="bg-slate-900 text-slate-200">
                          Draft
                        </option>
                        <option value="SENT" className="bg-slate-900 text-sky-300">
                          Sent
                        </option>
                        <option value="ACCEPTED" className="bg-slate-900 text-emerald-300">
                          Accepted
                        </option>
                        <option value="DECLINED" className="bg-slate-900 text-rose-300">
                          Declined
                        </option>
                      </select>
                    </div>
                  </div>

                  {/* Card Footer Controls */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPreviewQuote(quote)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                      >
                        <FileOutput className="h-3.5 w-3.5" />
                        Preview &amp; Export
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : quote.id)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition hover:text-amber-400"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-4 w-4" />
                            Hide Breakdown
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4" />
                            Breakdown ({quote.lineItems.length})
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(quote.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Expanded Quote Details */}
                {isExpanded && (
                  <div className="border-t border-slate-800 bg-slate-950/60 p-4 sm:p-5 rounded-b-2xl space-y-4">
                    {(quote.customerAddress ||
                      quote.customerPhone ||
                      quote.customerEmail) && (
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-400">
                        {quote.customerAddress && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-amber-400" />
                            {quote.customerAddress}
                          </span>
                        )}
                        {quote.customerPhone && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-amber-400" />
                            {quote.customerPhone}
                          </span>
                        )}
                        {quote.customerEmail && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-amber-400" />
                            {quote.customerEmail}
                          </span>
                        )}
                      </div>
                    )}

                    {quote.scopeSummary && (
                      <p className="text-sm leading-relaxed text-slate-300">
                        {quote.scopeSummary}
                      </p>
                    )}

                    {quote.lineItems.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-slate-800">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-900 text-slate-400 uppercase tracking-wider">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">Description</th>
                              <th className="px-3 py-2.5 font-semibold text-right">Qty</th>
                              <th className="px-3 py-2.5 font-semibold text-right">Unit</th>
                              <th className="px-3 py-2.5 font-semibold text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/80 text-slate-200">
                            {quote.lineItems.map((item) => (
                              <tr key={item.id}>
                                <td className="px-3 py-2.5">
                                  <span className="mr-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                                    {item.category}
                                  </span>
                                  {item.description}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                  {item.quantity} {item.unit}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                  {formatGBP(item.unitPrice)}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                                  {formatGBP(item.total)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <div className="w-full max-w-xs space-y-1 text-xs">
                        <div className="flex justify-between text-slate-400">
                          <span>Subtotal</span>
                          <span className="font-mono text-slate-200 tabular-nums">
                            {formatGBP(quote.subtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>VAT</span>
                          <span className="font-mono text-slate-200 tabular-nums">
                            {formatGBP(quote.vatAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-bold text-white">
                          <span>Total</span>
                          <span className="font-mono text-amber-400 tabular-nums">
                            {formatGBP(quote.total)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
