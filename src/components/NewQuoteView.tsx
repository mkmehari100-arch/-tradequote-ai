"use client";

import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Mic,
  Square,
  Plus,
  Trash2,
  Save,
  FileText,
  FileOutput,
  User,
  Wrench,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import {
  calculateQuoteTotals,
  formatGBP,
  SAMPLE_JOB_NOTES,
  SAMPLE_LINE_ITEMS,
} from "@/lib/defaults";
import type {
  BusinessSettingsData,
  GeneratedQuotePayload,
  LineItem,
  LineItemCategory,
  QuoteRecord,
} from "@/lib/types";

interface NewQuoteViewProps {
  settings: BusinessSettingsData;
  isGuest: boolean;
  onQuoteCreated: (quote: QuoteRecord, openExport?: boolean) => void;
  onPreviewQuote: (quote: QuoteRecord) => void;
  onRequireUpgrade: (reason: string) => void;
  onRequireSignup: (reason: string) => void;
  onUsageUpdate: (usage: NonNullable<GeneratedQuotePayload["usage"]>) => void;
  onNotify: (message: string, type?: "success" | "info" | "error") => void;
}

function createEmptyLineItem(): LineItem {
  return {
    id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: "",
    category: "Labour",
    quantity: 1,
    unit: "hrs",
    unitPrice: 0,
    total: 0,
  };
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not encode recorded audio."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read audio recording."));
    reader.readAsDataURL(blob);
  });
}

export function NewQuoteView({
  settings,
  isGuest,
  onQuoteCreated,
  onPreviewQuote,
  onRequireUpgrade,
  onRequireSignup,
  onUsageUpdate,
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
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiDrafted, setAiDrafted] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelRecordingRef = useRef(false);
  const quoteFormSectionRef = useRef<HTMLDivElement | null>(null);

  const { subtotal, vatAmount, total } = calculateQuoteTotals(
    lineItems,
    settings.vatRegistered
  );

  // Clean up mic stream and interval on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const applyGeneratedQuote = (data: GeneratedQuotePayload) => {
    if (data.customerName) setCustomerName(data.customerName);
    if (data.customerAddress) setCustomerAddress(data.customerAddress);
    if (data.customerEmail) setCustomerEmail(data.customerEmail);
    if (data.customerPhone) setCustomerPhone(data.customerPhone);
    if (data.jobTitle) setJobTitle(data.jobTitle);
    if (data.scopeSummary) setScopeSummary(data.scopeSummary);
    if (Array.isArray(data.lineItems) && data.lineItems.length > 0) {
      setLineItems(data.lineItems);
    }
    setAiDrafted(true);
    onNotify(
      `Quote drafted with ${data.lineItems.length} itemised lines. Review & save below.`,
      "success"
    );
    window.setTimeout(() => {
      quoteFormSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 120);
  };

  const callGenerateQuoteApi = async (payload: {
    notes?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setIsGenerating(true);
    setMicError(null);
    try {
      const response = await fetch("/api/generate-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          businessSettings: settings,
        }),
      });

      const data = await response.json();
      if (response.status === 402 && data.error === "FREE_LIMIT_REACHED") {
        onRequireUpgrade(
          data.message ||
            "You have reached your 3 free AI quotes limit. Upgrade to Trade Pro (£49/mo) for unlimited quotes."
        );
        return;
      }
      if (response.status === 403 && data.error === "GUEST_LIMIT_REACHED") {
        onRequireSignup(
          data.message ||
            "You've used both free demo quotes. Create a free TradeQuote AI account to keep generating quotes."
        );
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || "Failed to generate quote with AI");
      }

      const generated = data as GeneratedQuotePayload;
      if (generated.usage) {
        onUsageUpdate(generated.usage);
      }
      applyGeneratedQuote(generated);
    } catch (error) {
      onNotify(
        error instanceof Error
          ? error.message
          : "AI quote generation failed. Please try again.",
        "error"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateFromText = async () => {
    if (!rawNotes.trim()) {
      onNotify("Type or paste rough job notes first, or record a voice note.", "error");
      return;
    }
    await callGenerateQuoteApi({ notes: rawNotes.trim() });
  };

  const stopMediaTracks = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    setMicError(null);

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      const msg =
        "Voice recording is not supported in this browser. Type or dictate into the Job Notes box instead.";
      setMicError(msg);
      onNotify(msg, "error");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const supportedType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || "";

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopMediaTracks();
        setIsRecording(false);

        if (cancelRecordingRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const mimeType = recorder.mimeType || supportedType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];

        if (audioBlob.size < 100) {
          onNotify("Recording was too short. Please try again.", "error");
          return;
        }

        try {
          const audioBase64 = await blobToBase64(audioBlob);
          await callGenerateQuoteApi({
            audioBase64,
            mimeType,
            notes: rawNotes.trim() || undefined,
          });
        } catch (err) {
          onNotify(
            err instanceof Error ? err.message : "Could not process voice note.",
            "error"
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      stopMediaTracks();
      setIsRecording(false);
      const isDenied =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" ||
          error.name === "PermissionDeniedError");
      const msg = isDenied
        ? "Microphone permission was denied. Allow mic access in your browser settings, or type your notes below."
        : "Could not access microphone. You can still type or paste rough job notes below.";
      setMicError(msg);
      onNotify(msg, "error");
    }
  };

  const handleStopAndGenerate = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      cancelRecordingRef.current = false;
      mediaRecorderRef.current.stop();
    }
  };

  const handleCancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      cancelRecordingRef.current = true;
      mediaRecorderRef.current.stop();
    } else {
      stopMediaTracks();
      setIsRecording(false);
    }
    onNotify("Voice recording cancelled.", "info");
  };

  const handleLoadSampleNotes = () => {
    setRawNotes(SAMPLE_JOB_NOTES);
    onNotify(
      "Loaded sample UK site notes — tap 'Generate Quote with AI' to extract!",
      "info"
    );
  };

  const handleLoadFullSample = () => {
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
    onNotify("Loaded full sample UK boiler swap quote", "info");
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

  const addLineItem = (category: LineItemCategory = "Materials") => {
    const unit =
      category === "Labour"
        ? "hrs"
        : category === "Callout"
          ? "visit"
          : "unit";
    setLineItems((prev) => [
      ...prev,
      {
        ...createEmptyLineItem(),
        category,
        unit,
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
    setAiDrafted(false);
    setMicError(null);
  };

  const handlePreviewDraft = () => {
    const cleanedItems = lineItems.filter((item) => item.description.trim() !== "");
    if (!jobTitle.trim() && cleanedItems.length === 0) {
      onNotify("Add a job title or generate a quote with AI before previewing.", "error");
      return;
    }

    const draftPreview: QuoteRecord = {
      id: "draft-preview",
      quoteNumber: "TQ-DRAFT",
      customerName: customerName.trim() || "Valued Customer",
      customerAddress: customerAddress.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      jobTitle: jobTitle.trim() || "Trade Quotation",
      scopeSummary: scopeSummary.trim(),
      lineItems: cleanedItems,
      subtotal,
      vatAmount,
      total,
      status: "DRAFT",
      createdAt: new Date().toISOString(),
    };

    onPreviewQuote(draftPreview);
  };

  const persistQuote = async (openExport: boolean) => {
    if (isGuest) {
      if (openExport) {
        handlePreviewDraft();
      }
      onRequireSignup(
        "Create a free account to save quotes to your private pipeline and issue sequential TQ-2026 quote numbers."
      );
      return;
    }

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
      onQuoteCreated(data, openExport);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : "Could not save quote",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistQuote(false);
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
            Speak a voice note or paste rough site notes to draft an itemised GBP quote
            {settings.vatRegistered ? " + 20% UK VAT." : " (No VAT)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            id="btn-load-sample-notes"
            onClick={handleLoadSampleNotes}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
          >
            <FileText className="h-3.5 w-3.5 text-amber-400" />
            Sample Notes
          </button>
          <button
            type="button"
            id="btn-load-sample-job"
            onClick={handleLoadFullSample}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            Fill Full Example
          </button>
        </div>
      </div>

      {/* Section 1: AI Voice & Site Notes Engine */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/95 p-5 shadow-lg shadow-black/25">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              AI Quote Extractor (Voice or Notes)
            </h2>
          </div>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
            Gemini 2.5 Flash Live
          </span>
        </div>

        <textarea
          id="input-raw-notes"
          rows={4}
          value={rawNotes}
          disabled={isGenerating}
          onChange={(e) => setRawNotes(e.target.value)}
          placeholder="Paste rough notes from site, e.g. 'Swap old Ideal boiler for Worcester 4000 30kW combi for Mrs Jenkins at 42 Maple Close BS8 4RT, magnetic filter, Hive stat, flush, 2 days labour @ £420/day + £65 callout'..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 disabled:opacity-60"
        />

        {/* Active Recording Banner */}
        {isRecording && (
          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" />
              </span>
              <div>
                <p className="text-sm font-bold text-rose-200">
                  Recording Voice Note…{" "}
                  <span className="font-mono text-white tabular-nums">
                    {formatTimer(recordingSeconds)}
                  </span>
                </p>
                <p className="text-xs text-rose-300/80">
                  Describe the customer, work required, materials, and labour days/hours.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-cancel-recording"
                onClick={handleCancelRecording}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="button"
                id="btn-stop-generate"
                onClick={handleStopAndGenerate}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-400 sm:flex-initial"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop &amp; Generate
              </button>
            </div>
          </div>
        )}

        {/* Microphone Fallback Warning */}
        {micError && (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{micError}</span>
          </div>
        )}

        {/* Primary Voice & AI Action Buttons */}
        {!isRecording && (
          <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              id="btn-voice-capture"
              disabled={isGenerating}
              onClick={handleStartRecording}
              className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3.5 text-sm font-bold text-white transition hover:border-amber-500/60 hover:bg-slate-700/90 active:scale-[0.99] disabled:opacity-50"
            >
              <Mic className="h-4 w-4 text-amber-400" />
              Record Voice Note
            </button>
            <button
              type="button"
              id="btn-ai-generate"
              disabled={isGenerating || !rawNotes.trim()}
              onClick={handleGenerateFromText}
              className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Drafting with Gemini 2.5 Flash…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Quote with AI
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* AI Drafted Confirmation Banner */}
      {aiDrafted && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>AI draft populated.</strong> Check quantities, unit prices, and
              customer details below before saving.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAiDrafted(false)}
            aria-label="Dismiss AI draft notice"
            className="text-emerald-300/70 hover:text-emerald-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Section 2: Customer & Job Overview */}
      <div
        ref={quoteFormSectionRef}
        className="grid gap-6 scroll-mt-20 lg:grid-cols-2"
      >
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
                Site Address &amp; Postcode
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-add-materials"
              onClick={() => addLineItem("Materials")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Materials
            </button>
            <button
              type="button"
              id="btn-add-labour"
              onClick={() => addLineItem("Labour")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Labour
            </button>
            <button
              type="button"
              id="btn-add-callout"
              onClick={() => addLineItem("Callout")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Callout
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
                        <option value="Materials">Materials</option>
                        <option value="Labour">Labour</option>
                        <option value="Callout">Callout</option>
                        <option value="Other">Other</option>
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

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              id="btn-clear-quote"
              onClick={handleReset}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3.5 text-sm font-semibold text-slate-300 transition hover:bg-slate-700"
            >
              Clear
            </button>
            <button
              type="button"
              id="btn-preview-export-draft"
              onClick={handlePreviewDraft}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/25 active:scale-[0.99]"
            >
              <FileOutput className="h-4 w-4" />
              Preview &amp; Export
            </button>
            <button
              type="button"
              id="btn-save-and-export-quote"
              disabled={isSaving}
              onClick={() => persistQuote(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save &amp; Export PDF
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
