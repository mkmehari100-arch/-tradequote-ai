"use client";

import { useState } from "react";
import {
  Sparkles,
  Mic,
  Plus,
  Trash2,
  Save,
  FileText,
  User,
  Wrench,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  calculateQuoteTotals,
  formatGBP,
  SAMPLE_JOB_NOTES,
  SAMPLE_LINE_ITEMS,
} from "@/lib/defaults";
import type {
  BusinessSettingsData,
  LineItem,
  LineItemCategory,
  QuoteRecord,
} from "@/lib/types";

interface NewQuoteViewProps {
  settings: BusinessSettingsData;
  onQuoteCreated: (quote: QuoteRecord) => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

function createEmptyLineItem(): LineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: "",
    category: "LABOUR",
    quantity: 1,
    unit: "unit",
    unitPrice: 0,
    total: 0,
  };
}

export function NewQuoteView({
  settings,
  onQuoteCreated,
  onNotify,
}: NewQuoteViewProps) {
  const [rawNotes, setRawNotes] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [scopeSummary, setScopeSummary] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([createEmptyLineItem()]);
  const [isSaving, setIsSaving] = useState(false);

  const { subtotal, vatAmount, total } = calculateQuoteTotals(
    lineItems,
    settings.vatRegistered
  );

  const handleLoadSample = () => {
    setRawNotes(SAMPLE_JOB_NOTES);
    setCustomerName("Mrs Sarah Jenkins");
    setCustomerAddress("42 Maple Close, Bristol BS8 4RT");
    setCustomerPhone("07712 345678");
    setCustomerEmail("sarah.jenkins@example.co.uk");
    setJobTitle("Combi Boiler Replacement — Worcester Bosch 4000 30kW");
    setScopeSummary(
      "Decommission and remove existing Ideal boiler from utility room. Supply and install Worcester Bosch Greenstar 4000 30kW combi boiler with standard horizontal flue, Adey MagnaClean Pro2 filter, and Hive Mini smart thermostat. Perform chemical system flush, run condensate pipe to internal waste, commission and issue Gas Safe Benchmark certificate."
    );
    setLineItems(
      SAMPLE_LINE_ITEMS.map((item) => ({
        ...item,
        id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      }))
    );
    onNotify("Loaded sample UK boiler swap quote", "info");
  };

  const handlePhase2Action = (feature: string) => {
    onNotify(`${feature} will be connected to Gemini 2.5 Flash in Phase 2.`, "info");
  };

  const updateLineItem = (
    id: string,
    field: keyof LineItem,
    value: string | number
  ) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, [field]: value };
        const qty = Number(next.quantity) || 0;
        const price = Number(next.unitPrice) || 0;
        next.total = Number((qty * price).toFixed(2));
        return next;
      })
    );
  };

  const addLineItem = (category: LineItemCategory = "MATERIALS") => {
    setLineItems((prev) => [
      ...prev,
      {
        ...createEmptyLineItem(),
        category,
        unit: category === "LABOUR" ? "hrs" : "unit",
      },
    ]);
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => {
      if (prev.length === 1) return [createEmptyLineItem()];
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleReset = () => {
    setRawNotes("");
    setCustomerName("");
    setCustomerAddress("");
    setCustomerPhone("");
    setCustomerEmail("");
    setJobTitle("");
    setScopeSummary("");
    setLineItems([createEmptyLineItem()]);
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !jobTitle.trim()) {
      onNotify("Please enter both a Customer Name and Job Title.", "error");
      return;
    }

    const cleanedItems = lineItems.filter((item) => item.description.trim() !== "");

    setIsSaving(true);
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerAddress,
          customerPhone,
          customerEmail,
          jobTitle,
          scopeSummary,
          lineItems: cleanedItems,
          vatRegistered: settings.vatRegistered,
          status: "DRAFT",
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save quote");
      }

      handleReset();
      onQuoteCreated(data);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not save quote",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveQuote} className="space-y-6 pb-8">
      {/* Page Title Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            New Trade Quote
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Jot rough site notes or enter itemised costs. Prices calculated in GBP
            {settings.vatRegistered ? " + 20% UK VAT." : " (No VAT)."}
          </p>
        </div>
        <button
          type="button"
          id="btn-load-sample-job"
          onClick={handleLoadSample}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-amber-300 active:scale-[0.99]"
        >
          <FileText className="h-4 w-4 text-amber-400" />
          Load UK Sample Job
        </button>
      </div>

      {/* Section 1: Quick Site Notes / Voice Capture (Phase 2 AI Entry Point) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Rough Job Notes / Voice Transcript
            </h2>
          </div>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-400 border border-slate-700">
            Gemini 2.5 Flash • Phase 2
          </span>
        </div>

        <textarea
          id="input-raw-notes"
          rows={4}
          value={rawNotes}
          onChange={(e) => setRawNotes(e.target.value)}
          placeholder="e.g. Swap old 18yr boiler for Worcester 4000 30kW combi at 42 Maple Close, add magnetic filter, Hive stat, flush system, 2 days labour..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
        />

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            id="btn-voice-capture"
            onClick={() => handlePhase2Action("Voice recording & transcription")}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-700/80"
          >
            <Mic className="h-4 w-4 text-amber-400" />
            Record Voice Note
          </button>
          <button
            type="button"
            id="btn-ai-generate"
            onClick={() => handlePhase2Action("AI itemised quote generation")}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            <Sparkles className="h-4 w-4" />
            Auto-Draft Quote with AI
          </button>
        </div>
      </section>

      {/* Section 2: Customer & Job Overview */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Customer Details */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Customer Details
            </h2>
          </div>

          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="input-customer-name"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Customer Name <span className="text-amber-400">*</span>
              </label>
              <input
                id="input-customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Mrs Sarah Jenkins"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="input-customer-address"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Site Address & Postcode
              </label>
              <input
                id="input-customer-address"
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="e.g. 42 Maple Close, Bristol BS8 4RT"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="input-customer-phone"
                  className="mb-1.5 block text-xs font-medium text-slate-400"
                >
                  Phone Number
                </label>
                <input
                  id="input-customer-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="07700 900000"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                />
              </div>
              <div>
                <label
                  htmlFor="input-customer-email"
                  className="mb-1.5 block text-xs font-medium text-slate-400"
                >
                  Email Address
                </label>
                <input
                  id="input-customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@example.co.uk"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Job Scope */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20">
          <div className="mb-4 flex items-center gap-2">
            <Wrench className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Job Specification
            </h2>
          </div>

          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="input-job-title"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Job Title <span className="text-amber-400">*</span>
              </label>
              <input
                id="input-job-title"
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Combi Boiler Replacement & System Flush"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="input-scope-summary"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Scope of Works Summary
              </label>
              <textarea
                id="input-scope-summary"
                rows={5}
                value={scopeSummary}
                onChange={(e) => setScopeSummary(e.target.value)}
                placeholder="Describe what is included, materials standard, commissioning, waste removal, and any exclusions..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Section 3: Itemised Line Items */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg shadow-black/20">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Itemised Breakdown
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-add-materials"
              onClick={() => addLineItem("MATERIALS")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Materials
            </button>
            <button
              type="button"
              id="btn-add-labour"
              onClick={() => addLineItem("LABOUR")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Labour
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {lineItems.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition hover:border-slate-700"
            >
              <div className="grid gap-3 md:grid-cols-12 md:items-center">
                {/* Category + Description */}
                <div className="md:col-span-6 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-500">
                      ITEM #{idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Item ${idx + 1} category`}
                        value={item.category}
                        onChange={(e) =>
                          updateLineItem(
                            item.id,
                            "category",
                            e.target.value as LineItemCategory
                          )
                        }
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="MATERIALS">Materials</option>
                        <option value="LABOUR">Labour</option>
                        <option value="OTHER">Plant / Other</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Remove item ${idx + 1}`}
                        onClick={() => removeLineItem(item.id)}
                        className="rounded-md p-1 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      updateLineItem(item.id, "description", e.target.value)
                    }
                    placeholder="Description of work or material..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Qty, Unit, Unit Price, Row Total */}
                <div className="grid grid-cols-3 gap-2 md:col-span-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.25"
                      value={item.quantity}
                      onChange={(e) =>
                        updateLineItem(
                          item.id,
                          "quantity",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) =>
                        updateLineItem(item.id, "unit", e.target.value)
                      }
                      placeholder="hrs/unit"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Price (£)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateLineItem(
                          item.id,
                          "unitPrice",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800 pt-2 md:col-span-2 md:flex-col md:items-end md:border-t-0 md:pt-0">
                  <span className="text-xs text-slate-400 md:mb-1">Line Total</span>
                  <span className="font-mono text-base font-bold text-white tabular-nums">
                    {formatGBP(item.quantity * item.unitPrice)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: UK VAT Summary & Save Action */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/95 p-5 shadow-lg shadow-black/25">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5 text-sm sm:min-w-[260px]">
            <div className="flex items-center justify-between gap-8 text-slate-400">
              <span>Subtotal (Net)</span>
              <span className="font-mono font-medium text-slate-200 tabular-nums">
                {formatGBP(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-8 text-slate-400">
              <span>
                {settings.vatRegistered ? "UK VAT (20%)" : "VAT (Not Registered)"}
              </span>
              <span className="font-mono font-medium text-slate-200 tabular-nums">
                {formatGBP(vatAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-8 border-t border-slate-800 pt-2 text-base font-bold text-white">
              <span>Total Quote</span>
              <span className="font-mono text-xl text-amber-400 tabular-nums">
                {formatGBP(total)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              id="btn-clear-quote"
              onClick={handleReset}
              className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-300 transition hover:bg-slate-700"
            >
              Clear
            </button>
            <button
              type="submit"
              id="btn-save-quote"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Quote Draft
                </>
              )}
            </button>
          </div>
        </div>

        {settings.vatRegistered && settings.vatNumber && (
          <div className="mt-4 flex items-center gap-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>
              Issuing as <strong className="text-slate-300">{settings.companyName}</strong>{" "}
              (VAT No: <span className="font-mono text-slate-300">{settings.vatNumber}</span>)
            </span>
          </div>
        )}
      </section>
    </form>
  );
}
